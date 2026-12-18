/**
 * Small WebAudio synth for Crystal Crush 2030.
 * No audio files are downloaded. Every sound is built from tones and noise.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let masterVolume = 0.7;
let musicOn = false;
let musicWorld = 0;
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicStep = 0;

const WORLD_ROOTS = [261.63, 293.66, 246.94, 220, 277.18, 196, 329.63, 311.13, 233.08, 207.65];
const SCALE_STEPS = [0, 3, 5, 7, 10, 12, 10, 7];

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  return ctx;
}

function getMaster(audio: AudioContext): GainNode {
  if (!master) {
    master = audio.createGain();
    master.gain.value = masterVolume;
    master.connect(audio.destination);
  }
  return master;
}

export function ensureAudio(): void {
  const audio = getCtx();
  if (audio && audio.state === "suspended") void audio.resume().catch(() => {});
}

export function setMasterVolume(volume: number): void {
  masterVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.7));
  if (master) master.gain.value = masterVolume;
}

type ToneOptions = {
  freq: number;
  to?: number;
  dur?: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
};

function tone({ freq, to, dur = 0.09, type = "triangle", vol = 0.05, delay = 0 }: ToneOptions): void {
  const audio = getCtx();
  if (!audio) return;
  try {
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), start);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(getMaster(audio));
    osc.start(start);
    osc.stop(start + dur + 0.03);
  } catch {
    /* Audio must never stop the game. */
  }
}

function noise(dur: number, vol: number, freq: number, delay = 0): void {
  const audio = getCtx();
  if (!audio) return;
  try {
    const start = audio.currentTime + delay;
    const length = Math.max(1, Math.floor(audio.sampleRate * dur));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, vol), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(getMaster(audio));
    source.start(start);
  } catch {
    /* Audio must never stop the game. */
  }
}

export type SfxName =
  | "swap"
  | "invalid"
  | "match"
  | "special"
  | "bomb"
  | "nova"
  | "chaos"
  | "booster"
  | "shuffle"
  | "treasure"
  | "boss"
  | "win"
  | "lose"
  | "click";

export function playSfx(name: SfxName, step = 1): void {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === "suspended") void audio.resume().catch(() => {});
  const lift = Math.min(6, Math.max(0, step - 1));
  const pitch = 1 + lift * 0.09;
  if (name === "swap") {
    tone({ freq: 420, to: 560, dur: 0.07, type: "sine", vol: 0.05 });
  } else if (name === "invalid") {
    tone({ freq: 190, to: 140, dur: 0.12, type: "square", vol: 0.03 });
  } else if (name === "match") {
    tone({ freq: 660 * pitch, to: 880 * pitch, dur: 0.12, type: "triangle", vol: 0.06 });
    tone({ freq: 990 * pitch, dur: 0.09, type: "sine", vol: 0.025, delay: 0.04 });
  } else if (name === "special") {
    tone({ freq: 520, to: 1320, dur: 0.22, type: "sawtooth", vol: 0.035 });
    tone({ freq: 1560, to: 2080, dur: 0.18, type: "sine", vol: 0.03, delay: 0.05 });
  } else if (name === "bomb") {
    noise(0.26, 0.12, 180);
    tone({ freq: 150, to: 55, dur: 0.3, type: "sine", vol: 0.08 });
  } else if (name === "nova") {
    [523, 659, 784, 1047].forEach((freq, i) => tone({ freq, dur: 0.24, type: "sine", vol: 0.045, delay: i * 0.045 }));
    noise(0.3, 0.05, 2400);
  } else if (name === "chaos") {
    tone({ freq: 300, to: 80, dur: 0.4, type: "sawtooth", vol: 0.04 });
    noise(0.35, 0.08, 600);
    [880, 1175, 1568].forEach((freq, i) => tone({ freq, dur: 0.12, type: "square", vol: 0.02, delay: 0.08 + i * 0.05 }));
  } else if (name === "booster") {
    tone({ freq: 500, to: 760, dur: 0.14, type: "square", vol: 0.03 });
  } else if (name === "shuffle") {
    tone({ freq: 400, to: 900, dur: 0.2, type: "sine", vol: 0.035 });
    noise(0.2, 0.04, 1500);
  } else if (name === "treasure") {
    [784, 988, 1319].forEach((freq, i) => tone({ freq, dur: 0.18, type: "sine", vol: 0.05, delay: i * 0.07 }));
  } else if (name === "boss") {
    tone({ freq: 120, to: 70, dur: 0.3, type: "sawtooth", vol: 0.05 });
  } else if (name === "win") {
    [523, 659, 784, 1047, 1319].forEach((freq, i) =>
      tone({ freq, dur: i === 4 ? 0.5 : 0.2, type: "triangle", vol: 0.055, delay: i * 0.11 })
    );
  } else if (name === "lose") {
    [440, 370, 294, 220].forEach((freq, i) => tone({ freq, dur: 0.24, type: "triangle", vol: 0.05, delay: i * 0.13 }));
  } else if (name === "click") {
    tone({ freq: 620, dur: 0.05, type: "sine", vol: 0.035 });
  }
}

/** Soft looping arpeggio. The root note changes with the world. */
export function setMusic(on: boolean, world = 0): void {
  musicWorld = Math.max(0, Math.min(WORLD_ROOTS.length - 1, Math.floor(world)));
  if (on === musicOn) return;
  musicOn = on;
  if (on) {
    if (typeof window === "undefined") return;
    ensureAudio();
    musicStep = 0;
    musicTimer = setInterval(() => {
      if (!musicOn) return;
      const audio = getCtx();
      if (!audio || audio.state !== "running") return;
      const root = WORLD_ROOTS[musicWorld];
      const semis = SCALE_STEPS[musicStep % SCALE_STEPS.length];
      const freq = root * Math.pow(2, semis / 12);
      musicStep += 1;
      tone({ freq, dur: 0.42, type: "sine", vol: 0.016 });
      if (musicStep % 4 === 0) tone({ freq: freq / 2, dur: 0.6, type: "triangle", vol: 0.012 });
    }, 430);
  } else if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
