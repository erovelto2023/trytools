/**
 * Sound analysis helpers for the Clipwright editor: waveform peaks, quiet-gap
 * detection, beat detection, level normalising, reversing and WAV writing.
 * The core works on plain sample arrays, so the same code runs in the browser
 * and in Node tests. Browser helpers at the end decode a media URL to samples.
 */

export type PauseRange = { startSec: number; endSec: number };
export type AnalysedSamples = { channels: Float32Array[]; sampleRate: number };

function finitePositive(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

/** Mixes channels into one mono signal. */
export function monoMix(channels: readonly Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0];
  const length = channels.reduce((min, channel) => Math.min(min, channel.length), Number.POSITIVE_INFINITY);
  const out = new Float32Array(length);
  for (const channel of channels) {
    for (let i = 0; i < length; i += 1) out[i] += channel[i];
  }
  const scale = 1 / channels.length;
  for (let i = 0; i < length; i += 1) out[i] *= scale;
  return out;
}

/** Turns samples into `buckets` peak levels from 0 to 1, scaled so the loudest bucket is 1. */
export function waveformPeaks(samples: Float32Array, buckets: number): number[] {
  const count = Math.max(1, Math.floor(Number.isFinite(buckets) ? buckets : 1));
  const peaks = new Array<number>(count).fill(0);
  if (samples.length === 0) return peaks;
  let loudest = 0;
  for (let b = 0; b < count; b += 1) {
    const from = Math.floor((b * samples.length) / count);
    const to = Math.max(from + 1, Math.floor(((b + 1) * samples.length) / count));
    let peak = 0;
    for (let i = from; i < to && i < samples.length; i += 1) {
      const value = Math.abs(samples[i]);
      if (value > peak) peak = value;
    }
    peaks[b] = peak;
    if (peak > loudest) loudest = peak;
  }
  if (loudest <= 0) return peaks;
  return peaks.map((peak) => Math.round((peak / loudest) * 1000) / 1000);
}

/**
 * The typical loud level of a recording: the 80th percentile of the level of
 * short windows. Quiet gaps and single spikes do not pull it far.
 */
export function activeLevel(samples: Float32Array, sampleRate: number = 48000): number {
  if (samples.length === 0) return 0;
  const windowSize = Math.max(1, Math.round(finitePositive(sampleRate, 48000) * 0.05));
  const levels: number[] = [];
  for (let from = 0; from < samples.length; from += windowSize) {
    const to = Math.min(samples.length, from + windowSize);
    let sum = 0;
    for (let i = from; i < to; i += 1) sum += samples[i] * samples[i];
    levels.push(Math.sqrt(sum / Math.max(1, to - from)));
  }
  levels.sort((a, b) => a - b);
  const index = Math.min(levels.length - 1, Math.floor(levels.length * 0.8));
  return levels[index] ?? 0;
}

/** Root-mean-square level of the whole signal, from 0 to 1. */
export function rmsLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

/**
 * The gain that brings the loud parts of a recording to about the target level.
 * The result stays between 0.25 and 2, the range a clip volume accepts.
 */
export function normaliseGain(samples: Float32Array, sampleRate: number = 48000, targetDb: number = -18): number {
  const level = activeLevel(samples, sampleRate);
  if (level <= 0.0001) return 1;
  const target = Math.pow(10, finitePositive(-targetDb, 18) / -20);
  const gain = target / level;
  return Math.round(Math.min(2, Math.max(0.25, gain)) * 100) / 100;
}

/**
 * Finds quiet gaps in speech. A gap must last at least `minPauseSec` and sit
 * under the level threshold. The cut keeps `keepSec` of quiet at both ends, so
 * speech does not start or stop too hard. Times are seconds in the samples.
 */
export function findPauses(
  samples: Float32Array,
  sampleRate: number,
  options: { minPauseSec?: number; keepSec?: number; threshold?: number } = {}
): PauseRange[] {
  const rate = finitePositive(sampleRate, 48000);
  const minPauseSec = finitePositive(options.minPauseSec, 0.45);
  const keepSec = Math.max(0, Number.isFinite(options.keepSec) ? (options.keepSec as number) : 0.15);
  const duration = samples.length / rate;
  if (samples.length === 0) return [];
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
  }
  if (peak <= 0) return [];
  const threshold = options.threshold !== undefined && options.threshold > 0 ? options.threshold : Math.max(0.004, peak * 0.06);
  const windowSize = Math.max(1, Math.round(rate * 0.02));
  const windows: boolean[] = [];
  for (let from = 0; from < samples.length; from += windowSize) {
    const to = Math.min(samples.length, from + windowSize);
    let loud = false;
    for (let i = from; i < to; i += 1) {
      if (Math.abs(samples[i]) >= threshold) {
        loud = true;
        break;
      }
    }
    windows.push(!loud);
  }
  const ranges: PauseRange[] = [];
  const windowSec = windowSize / rate;
  let runStart = -1;
  const closeRun = (endIndex: number) => {
    if (runStart < 0) return;
    const startSec = runStart * windowSec;
    const endSec = Math.min(duration, endIndex * windowSec);
    runStart = -1;
    if (endSec - startSec < minPauseSec) return;
    let cutStart = startSec;
    let cutEnd = endSec;
    if (startSec <= 0.02) cutEnd = endSec - keepSec;
    else if (endSec >= duration - 0.02) cutStart = startSec + keepSec;
    else {
      cutStart = startSec + keepSec;
      cutEnd = endSec - keepSec;
    }
    if (cutEnd - cutStart < 0.1) return;
    ranges.push({
      startSec: Math.round(cutStart * 100) / 100,
      endSec: Math.round(Math.min(duration, cutEnd) * 100) / 100,
    });
  };
  for (let w = 0; w < windows.length; w += 1) {
    if (windows[w]) {
      if (runStart < 0) runStart = w;
    } else {
      closeRun(w);
    }
  }
  closeRun(windows.length);
  return ranges.filter((range) => range.endSec - range.startSec >= 0.1);
}

/**
 * Estimates beat times in seconds. Energy jumps that stand well above the
 * average become beats, with at least 0.25 s between beats.
 */
export function detectBeats(samples: Float32Array, sampleRate: number): number[] {
  const rate = finitePositive(sampleRate, 48000);
  if (samples.length === 0) return [];
  const frame = Math.max(256, Math.round(rate * 0.046));
  const hop = Math.max(128, Math.round(frame / 2));
  const energies: number[] = [];
  for (let from = 0; from + frame <= samples.length; from += hop) {
    let sum = 0;
    for (let i = from; i < from + frame; i += 1) sum += samples[i] * samples[i];
    energies.push(sum / frame);
  }
  if (energies.length < 3) return [];
  const onsets: number[] = [0];
  for (let i = 1; i < energies.length; i += 1) onsets.push(Math.max(0, energies[i] - energies[i - 1]));
  const mean = onsets.reduce((sum, value) => sum + value, 0) / onsets.length;
  const variance = onsets.reduce((sum, value) => sum + (value - mean) * (value - mean), 0) / onsets.length;
  const threshold = mean + Math.sqrt(variance) * 1.2;
  const times: number[] = [];
  const minGapSec = 0.25;
  let lastSec = -minGapSec;
  for (let i = 1; i < onsets.length - 1; i += 1) {
    const value = onsets[i];
    if (value <= threshold || value < onsets[i - 1] || value < onsets[i + 1]) continue;
    const time = (i * hop) / rate;
    if (time - lastSec < minGapSec) {
      if (value > onsets[Math.round((lastSec * rate) / hop)] && times.length > 0) {
        times[times.length - 1] = Math.round(time * 100) / 100;
        lastSec = time;
      }
      continue;
    }
    if (times.length >= 120) break;
    times.push(Math.round(time * 100) / 100);
    lastSec = time;
  }
  return times;
}

/** Reverses every channel into new arrays. */
export function reverseChannels(channels: readonly Float32Array[]): Float32Array[] {
  return channels.map((channel) => {
    const out = new Float32Array(channel.length);
    for (let i = 0; i < channel.length; i += 1) out[i] = channel[channel.length - 1 - i];
    return out;
  });
}

/** Writes channels as a 16-bit PCM WAV file. */
export function encodeWav(channels: readonly Float32Array[], sampleRate: number): Uint8Array<ArrayBuffer> {
  const count = Math.max(1, Math.min(2, channels.length));
  const rate = Math.round(finitePositive(sampleRate, 44100));
  const length = channels[0]?.length ?? 0;
  const bytes = new Uint8Array(new ArrayBuffer(44 + length * count * 2));
  const view = new DataView(bytes.buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) bytes[offset + i] = text.charCodeAt(i);
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + length * count * 2, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, count, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * count * 2, true);
  view.setUint16(32, count * 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, length * count * 2, true);
  let offset = 44;
  for (let i = 0; i < length; i += 1) {
    for (let c = 0; c < count; c += 1) {
      const channel = channels[Math.min(c, channels.length - 1)];
      const value = Math.max(-1, Math.min(1, channel[i] ?? 0));
      view.setInt16(offset, Math.round(value * 32767), true);
      offset += 2;
    }
  }
  return bytes;
}

/* ------------------------------------------------------------------ */
/* Browser helpers                                                     */
/* ------------------------------------------------------------------ */

/** Files larger than this are not decoded, so a long video cannot use up the memory of the tab. */
export const MAX_ANALYSIS_BYTES = 64 * 1024 * 1024;
/** Timeline waveforms skip media longer than this, in seconds. */
export const MAX_WAVEFORM_SECONDS = 120;
/** Timeline waveforms skip media larger than this, in bytes. */
export const MAX_WAVEFORM_BYTES = 24 * 1024 * 1024;
/** Sample rate of the decoder. Sound analysis needs far less than full music quality. */
const ANALYSIS_SAMPLE_RATE = 16000;

let decodeCtx: AudioContext | null = null;

/**
 * Reads a media URL into decoded samples. Uses the Web Audio decoder of the browser.
 * The whole file is decoded, so large files are refused with a message the user can read.
 */
export async function decodeUrl(url: string): Promise<AnalysedSamples> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not read the media file.");
  const blob = await response.blob();
  if (blob.size > MAX_ANALYSIS_BYTES) {
    throw new Error("This file is too large to analyse in the browser. Use a shorter clip.");
  }
  const data = await blob.arrayBuffer();
  if (!decodeCtx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error("This browser cannot read sound for analysis.");
    try {
      decodeCtx = new Ctor({ sampleRate: ANALYSIS_SAMPLE_RATE });
    } catch {
      decodeCtx = new Ctor();
    }
  }
  const buffer = await decodeCtx.decodeAudioData(data);
  const channels: Float32Array[] = [];
  for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c += 1) channels.push(buffer.getChannelData(c));
  return { channels, sampleRate: buffer.sampleRate };
}

const peaksCache = new Map<string, Promise<number[]>>();

/** Waveform peaks for a media URL, cached per URL. Empty on failure. */
export function peaksForUrl(url: string, buckets: number = 240): Promise<number[]> {
  const key = `${url}#${buckets}`;
  const cached = peaksCache.get(key);
  if (cached) return cached;
  const job = decodeUrl(url)
    .then(({ channels, sampleRate }) => waveformPeaks(monoMix(channels), buckets))
    .catch(() => {
      peaksCache.delete(key);
      return [] as number[];
    });
  peaksCache.set(key, job);
  return job;
}
