/** Small WebAudio synth for Fluxball 2030. No audio files are downloaded. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let masterVolume = 0.7;
let musicOn = false;
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicStep = 0;
const MUSIC_NOTES = [196, 246.94, 293.66, 369.99, 440, 369.99, 293.66, 246.94];

function getMaster(audio: AudioContext): GainNode {
  if (!master) {
    master = audio.createGain();
    master.gain.value = masterVolume;
    master.connect(audio.destination);
  }
  return master;
}

export function setMasterVolume(volume: number): void {
  masterVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.7));
  if (master) master.gain.value = masterVolume;
}

/** Soft looping arpeggio. Stops cleanly when turned off. */
export function setMusic(on: boolean): void {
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
      const freq = MUSIC_NOTES[musicStep % MUSIC_NOTES.length];
      musicStep += 1;
      tone({ freq, dur: 0.34, type: "sine", vol: 0.018 });
      if (musicStep % 4 === 0) tone({ freq: freq / 2, dur: 0.5, type: "triangle", vol: 0.012 });
    }, 420);
  } else if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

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

export function ensureAudio(): void {
  const audio = getCtx();
  if (audio && audio.state === "suspended") void audio.resume().catch(() => {});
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
    gain.gain.exponentialRampToValueAtTime(vol, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(getMaster(audio));
    osc.start(start);
    osc.stop(start + dur + 0.03);
  } catch {
    /* Audio failures must never stop the game. */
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
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(getMaster(audio));
    source.start(start);
  } catch {
    /* Ignore audio failures. */
  }
}

export function playSfx(name: string): void {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === "suspended") void audio.resume().catch(() => {});
  switch (name) {
    case "flip":
      tone({ freq: 190, to: 80, dur: 0.055, type: "square", vol: 0.04 });
      noise(0.045, 0.03, 1800);
      break;
    case "sling":
      tone({ freq: 520, to: 300, dur: 0.07, type: "triangle", vol: 0.045 });
      break;
    case "bumper":
      tone({ freq: 680, to: 420, dur: 0.08, type: "triangle", vol: 0.055 });
      noise(0.04, 0.035, 2400);
      break;
    case "target":
      tone({ freq: 760, dur: 0.06, type: "square", vol: 0.04 });
      tone({ freq: 1020, dur: 0.07, type: "square", vol: 0.03, delay: 0.04 });
      break;
    case "bank":
      [523, 659, 784, 1047].forEach((freq, i) => tone({ freq, dur: 0.11, type: "triangle", vol: 0.05, delay: i * 0.05 }));
      break;
    case "spin":
      tone({ freq: 900, to: 1250, dur: 0.04, type: "sine", vol: 0.025 });
      break;
    case "orbit":
      tone({ freq: 420, to: 880, dur: 0.18, type: "sine", vol: 0.045 });
      break;
    case "launch":
      tone({ freq: 160, to: 640, dur: 0.2, type: "sawtooth", vol: 0.05 });
      break;
    case "drain":
      tone({ freq: 300, to: 90, dur: 0.34, type: "sawtooth", vol: 0.05 });
      break;
    case "save":
      tone({ freq: 440, to: 880, dur: 0.2, type: "triangle", vol: 0.055 });
      tone({ freq: 880, dur: 0.14, type: "triangle", vol: 0.04, delay: 0.15 });
      break;
    case "jackpot":
      [660, 880, 1100, 1320].forEach((freq, i) => tone({ freq, dur: 0.17, type: "triangle", vol: 0.055, delay: i * 0.07 }));
      noise(0.25, 0.04, 3200);
      break;
    case "super":
      [523, 784, 1047, 1319, 1568, 2093].forEach((freq, i) => tone({ freq, dur: 0.2, type: "triangle", vol: 0.055, delay: i * 0.065 }));
      noise(0.4, 0.045, 3800);
      break;
    case "bosshit":
      tone({ freq: 240, to: 130, dur: 0.14, type: "square", vol: 0.05 });
      noise(0.08, 0.04, 900);
      break;
    case "boss":
      tone({ freq: 110, to: 68, dur: 0.5, type: "sawtooth", vol: 0.06 });
      tone({ freq: 147, to: 98, dur: 0.45, type: "sawtooth", vol: 0.035, delay: 0.08 });
      break;
    case "bossdown":
      [220, 330, 440, 660, 880].forEach((freq, i) => tone({ freq, dur: 0.22, type: "sawtooth", vol: 0.045, delay: i * 0.09 }));
      noise(0.5, 0.05, 1400);
      break;
    case "mission":
      tone({ freq: 587, dur: 0.12, type: "square", vol: 0.038 });
      tone({ freq: 880, dur: 0.16, type: "square", vol: 0.038, delay: 0.1 });
      break;
    case "power":
      tone({ freq: 520, to: 1040, dur: 0.24, type: "triangle", vol: 0.055 });
      tone({ freq: 1300, dur: 0.12, type: "sine", vol: 0.035, delay: 0.18 });
      break;
    case "nudge":
      noise(0.05, 0.04, 400);
      break;
    case "tilt":
      tone({ freq: 160, to: 70, dur: 0.4, type: "square", vol: 0.06 });
      break;
    case "start":
      tone({ freq: 392, dur: 0.12, type: "triangle", vol: 0.05 });
      tone({ freq: 587, dur: 0.16, type: "triangle", vol: 0.05, delay: 0.1 });
      tone({ freq: 784, dur: 0.2, type: "triangle", vol: 0.05, delay: 0.2 });
      break;
    case "gameover":
      [440, 349, 262, 196, 131].forEach((freq, i) => tone({ freq, dur: 0.28, type: "sawtooth", vol: 0.05, delay: i * 0.15 }));
      break;
    default:
      break;
  }
}
