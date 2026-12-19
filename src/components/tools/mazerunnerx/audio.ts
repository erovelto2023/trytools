/** Small WebAudio synth for Maze Runner X 2030. No audio files are downloaded. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicOn = false;
let musicTimer: ReturnType<typeof setTimeout> | null = null;
let musicStep = 0;

// One short loop per world: bass notes and tempo in ms.
const THEMES: { notes: number[]; step: number; type: OscillatorType }[] = [
  { notes: [110, 164.81, 220, 164.81, 130.81, 196, 261.63, 196], step: 380, type: "triangle" },
  { notes: [98, 146.83, 196, 146.83, 110, 164.81, 220, 164.81], step: 420, type: "sine" },
  { notes: [82.41, 123.47, 164.81, 123.47, 92.5, 138.59, 185, 138.59], step: 310, type: "sawtooth" },
  { notes: [130.81, 196, 261.63, 196, 146.83, 220, 293.66, 220], step: 450, type: "sine" },
  { notes: [73.42, 110, 146.83, 110, 87.31, 130.81, 174.61, 130.81], step: 480, type: "triangle" },
  { notes: [103.83, 155.56, 207.65, 155.56, 116.54, 174.61, 233.08, 174.61], step: 340, type: "square" },
  { notes: [123.47, 185, 246.94, 185, 138.59, 207.65, 277.18, 207.65], step: 430, type: "sine" },
  { notes: [110, 220, 164.81, 246.94, 130.81, 261.63, 196, 293.66], step: 500, type: "triangle" },
  { notes: [155.56, 233.08, 311.13, 233.08, 174.61, 261.63, 349.23, 261.63], step: 290, type: "square" },
  { notes: [65.41, 98, 130.81, 98, 73.42, 110, 146.83, 110], step: 360, type: "sawtooth" },
];
let currentWorld = 0;

function getMaster(audio: AudioContext): GainNode {
  if (!master) {
    master = audio.createGain();
    master.gain.value = 0.7;
    master.connect(audio.destination);
  }
  return master;
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

/** Picks the music theme for a world (0..9). */
export function setMusicWorld(world: number): void {
  currentWorld = Math.max(0, Math.min(THEMES.length - 1, Math.round(world)));
}

function musicTick(): void {
  if (!musicOn) return;
  const theme = THEMES[currentWorld];
  const audio = getCtx();
  if (audio && audio.state === "running") {
    const freq = theme.notes[musicStep % theme.notes.length];
    musicStep += 1;
    tone({ freq, dur: 0.3, type: theme.type, vol: 0.015 });
    if (musicStep % 4 === 0) tone({ freq: freq * 2, dur: 0.12, type: "sine", vol: 0.008 });
    if (musicStep % 8 === 0) noise(0.05, 0.006, 5000);
  }
  musicTimer = setTimeout(musicTick, theme.step);
}

/** Soft looping bass pulse. Stops cleanly when turned off. */
export function setMusic(on: boolean): void {
  if (on === musicOn) return;
  musicOn = on;
  if (on) {
    if (typeof window === "undefined") return;
    ensureAudio();
    musicStep = 0;
    musicTimer = setTimeout(musicTick, 120);
  } else if (musicTimer !== null) {
    clearTimeout(musicTimer);
    musicTimer = null;
  }
}

type ToneOptions = {
  freq: number;
  to?: number;
  dur?: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
};

function tone({ freq, to, dur = 0.09, type = "triangle", vol = 0.045, delay = 0 }: ToneOptions): void {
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
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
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
    case "start":
      [392, 523, 659, 784].forEach((freq, i) => tone({ freq, dur: 0.14, type: "triangle", vol: 0.045, delay: i * 0.07 }));
      break;
    case "event":
    case "secret":
      [523, 659, 784, 1047].forEach((freq, i) => tone({ freq, dur: 0.13, type: "triangle", vol: 0.04, delay: i * 0.06 }));
      break;
    case "pickup":
    case "scan":
      tone({ freq: 660, to: 940, dur: 0.07, type: "sine", vol: 0.035 });
      break;
    case "coin":
      tone({ freq: 988, dur: 0.06, type: "square", vol: 0.018 });
      tone({ freq: 1319, dur: 0.09, type: "square", vol: 0.016, delay: 0.05 });
      break;
    case "key":
    case "unlock":
      [523, 659, 784].forEach((freq, i) => tone({ freq, dur: 0.1, type: "triangle", vol: 0.04, delay: i * 0.05 }));
      break;
    case "relic":
    case "rare":
      [660, 880, 1100, 1320, 1760].forEach((freq, i) => tone({ freq, dur: 0.15, type: "triangle", vol: 0.042, delay: i * 0.07 }));
      break;
    case "box":
      tone({ freq: 300, to: 700, dur: 0.14, type: "triangle", vol: 0.04 });
      noise(0.08, 0.02, 1800);
      break;
    case "shield":
      tone({ freq: 420, to: 840, dur: 0.16, type: "sine", vol: 0.045 });
      break;
    case "power":
      [440, 660, 880].forEach((freq, i) => tone({ freq, dur: 0.1, type: "triangle", vol: 0.04, delay: i * 0.05 }));
      break;
    case "freeze":
      tone({ freq: 1300, to: 420, dur: 0.22, type: "sine", vol: 0.04 });
      noise(0.14, 0.02, 3200);
      break;
    case "teleport":
      tone({ freq: 300, to: 1200, dur: 0.16, type: "sine", vol: 0.04 });
      tone({ freq: 1200, to: 500, dur: 0.12, type: "sine", vol: 0.03, delay: 0.1 });
      break;
    case "life":
      [523, 659, 784, 1047].forEach((freq, i) => tone({ freq, dur: 0.13, type: "triangle", vol: 0.045, delay: i * 0.07 }));
      break;
    case "door":
      tone({ freq: 180, to: 260, dur: 0.16, type: "square", vol: 0.035 });
      noise(0.06, 0.02, 900);
      break;
    case "alert":
      tone({ freq: 880, dur: 0.08, type: "square", vol: 0.02 });
      tone({ freq: 660, dur: 0.08, type: "square", vol: 0.02, delay: 0.09 });
      break;
    case "laserWarn":
    case "bossWarn":
      tone({ freq: 520, dur: 0.11, type: "square", vol: 0.022 });
      tone({ freq: 420, dur: 0.11, type: "square", vol: 0.022, delay: 0.14 });
      break;
    case "laser":
      tone({ freq: 1100, to: 320, dur: 0.14, type: "sawtooth", vol: 0.032 });
      break;
    case "hit":
      tone({ freq: 170, to: 70, dur: 0.22, type: "sawtooth", vol: 0.06 });
      noise(0.16, 0.05, 500);
      break;
    case "dash":
      tone({ freq: 380, to: 1100, dur: 0.12, type: "triangle", vol: 0.04 });
      noise(0.06, 0.02, 2400);
      break;
    case "pulse":
      tone({ freq: 240, to: 620, dur: 0.2, type: "sine", vol: 0.045 });
      tone({ freq: 620, to: 200, dur: 0.16, type: "sine", vol: 0.03, delay: 0.1 });
      break;
    case "phase":
      tone({ freq: 700, to: 1500, dur: 0.16, type: "sine", vol: 0.038 });
      break;
    case "shift":
      tone({ freq: 160, to: 110, dur: 0.24, type: "sawtooth", vol: 0.04 });
      noise(0.14, 0.025, 300);
      break;
    case "crumble":
      noise(0.2, 0.035, 420);
      break;
    case "enemyDown":
      tone({ freq: 620, to: 140, dur: 0.16, type: "square", vol: 0.045 });
      noise(0.12, 0.035, 1100);
      break;
    case "bossHit":
      tone({ freq: 220, to: 90, dur: 0.24, type: "square", vol: 0.055 });
      noise(0.2, 0.05, 700);
      break;
    case "bossDown":
      [440, 330, 262, 196, 131, 98].forEach((freq, i) => tone({ freq, dur: 0.24, type: "sawtooth", vol: 0.05, delay: i * 0.1 }));
      noise(0.7, 0.06, 600);
      break;
    case "clear":
      [523, 659, 784, 1047, 1319].forEach((freq, i) => tone({ freq, dur: 0.2, type: "triangle", vol: 0.05, delay: i * 0.08 }));
      break;
    case "gameover":
      [440, 349, 262, 196, 131].forEach((freq, i) => tone({ freq, dur: 0.26, type: "sawtooth", vol: 0.05, delay: i * 0.14 }));
      break;
    case "select":
    case "buy":
    case "upgrade":
      tone({ freq: 540, dur: 0.07, type: "triangle", vol: 0.04 });
      tone({ freq: 760, dur: 0.09, type: "triangle", vol: 0.035, delay: 0.06 });
      break;
    default:
      break;
  }
}
