/** Small WebAudio synth for Skyhopper 2030. No audio files are downloaded. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicOn = false;
let musicTimer: ReturnType<typeof setTimeout> | null = null;
let musicStep = 0;
let currentWorld = 0;

type Theme = { lead: number[]; bass: number[]; step: number; type: OscillatorType };

const N = {
  G2: 98,
  A2: 110,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196,
  A3: 220,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392,
  A4: 440,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880,
  B5: 987.77,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
};

// One short loop per world: lead, bass and step length in milliseconds. 0 is a rest.
const THEMES: Theme[] = [
  {
    lead: [N.E5, N.G5, N.C6, N.G5, N.A5, N.G5, N.E5, 0, N.F5, N.A5, N.C6, N.A5, N.G5, N.E5, N.D5, 0],
    bass: [N.C3, 0, N.G3, 0, N.A2, 0, N.C3, 0, N.F3, 0, N.C3, 0, N.G3, 0, N.G2, 0],
    step: 165,
    type: "triangle",
  },
  {
    lead: [N.A4, N.C5, N.E5, N.C5, N.D5, N.E5, N.G5, N.E5, N.F5, N.E5, N.D5, N.C5, N.D5, N.E5, N.C5, 0],
    bass: [N.A2, 0, N.E3, 0, N.F3, 0, N.C3, 0, N.D3, 0, N.A2, 0, N.E3, 0, N.A2, 0],
    step: 175,
    type: "square",
  },
  {
    lead: [N.C5, N.E5, N.G5, N.C6, N.B5, N.G5, N.E5, N.G5, N.A5, N.F5, N.C5, N.F5, N.G5, N.E5, N.D5, 0],
    bass: [N.C3, 0, N.G3, 0, N.C3, 0, N.G3, 0, N.F3, 0, N.C3, 0, N.G2, 0, N.G3, 0],
    step: 160,
    type: "triangle",
  },
  {
    lead: [N.E5, N.G5, N.B5, N.G5, N.A5, N.B5, N.D6, N.B5, N.C6, N.B5, N.A5, N.G5, N.E5, N.D5, N.E5, 0],
    bass: [N.E3, 0, N.B5 / 4, 0, N.E3, 0, N.G3, 0, N.A2, 0, N.E3, 0, N.B5 / 4, 0, N.E3, 0],
    step: 170,
    type: "sine",
  },
];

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

/** Picks the music theme for a world (0..3). */
export function setMusicWorld(world: number): void {
  currentWorld = Math.max(0, Math.min(THEMES.length - 1, Math.round(world)));
}

function musicTick(): void {
  if (!musicOn) return;
  const theme = THEMES[currentWorld];
  const audio = getCtx();
  if (audio && audio.state === "running") {
    const i = musicStep % theme.lead.length;
    const lead = theme.lead[i];
    const bass = theme.bass[i];
    if (lead > 0) tone({ freq: lead, dur: 0.16, type: theme.type, vol: 0.014 });
    if (bass > 0) tone({ freq: bass, dur: 0.24, type: "triangle", vol: 0.026 });
    if (i % 8 === 4) noise(0.04, 0.006, 5200);
    musicStep += 1;
  }
  musicTimer = setTimeout(musicTick, theme.step);
}

/** Soft looping tune. Stops cleanly when turned off. */
export function setMusic(on: boolean): void {
  if (on === musicOn) return;
  musicOn = on;
  if (on) {
    if (typeof window === "undefined") return;
    ensureAudio();
    musicStep = 0;
    musicTimer = setTimeout(musicTick, 140);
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
      [523, 659, 784, 1047].forEach((freq, i) => tone({ freq, dur: 0.14, type: "triangle", vol: 0.045, delay: i * 0.07 }));
      break;
    case "jump":
      tone({ freq: 320, to: 660, dur: 0.16, type: "square", vol: 0.028 });
      break;
    case "coin":
      tone({ freq: 988, dur: 0.055, type: "square", vol: 0.017 });
      tone({ freq: 1319, dur: 0.1, type: "square", vol: 0.015, delay: 0.05 });
      break;
    case "starCoin":
      [784, 988, 1175, 1568].forEach((freq, i) => tone({ freq, dur: 0.16, type: "triangle", vol: 0.05, delay: i * 0.07 }));
      tone({ freq: 2093, dur: 0.3, type: "sine", vol: 0.04, delay: 0.28 });
      break;
    case "gem":
      tone({ freq: 880, dur: 0.06, type: "triangle", vol: 0.03 });
      tone({ freq: 1320, dur: 0.09, type: "triangle", vol: 0.03, delay: 0.05 });
      break;
    case "diamond":
      [1175, 1568, 2093].forEach((freq, i) => tone({ freq, dur: 0.09, type: "sine", vol: 0.035, delay: i * 0.05 }));
      break;
    case "stomp":
      tone({ freq: 420, to: 130, dur: 0.11, type: "square", vol: 0.04 });
      noise(0.08, 0.03, 1200);
      break;
    case "bump":
      tone({ freq: 180, to: 110, dur: 0.08, type: "triangle", vol: 0.05 });
      break;
    case "brick":
      noise(0.16, 0.045, 900);
      tone({ freq: 240, to: 90, dur: 0.12, type: "square", vol: 0.035 });
      break;
    case "powerupAppear":
      [392, 523, 659, 784].forEach((freq, i) => tone({ freq, dur: 0.09, type: "triangle", vol: 0.032, delay: i * 0.055 }));
      break;
    case "powerup":
      [392, 523, 659, 784, 1047, 1319].forEach((freq, i) => tone({ freq, dur: 0.1, type: "triangle", vol: 0.04, delay: i * 0.055 }));
      break;
    case "hurt":
      tone({ freq: 520, to: 160, dur: 0.28, type: "sawtooth", vol: 0.045 });
      noise(0.12, 0.035, 700);
      break;
    case "die":
      [523, 392, 330, 262, 196].forEach((freq, i) => tone({ freq, dur: 0.18, type: "triangle", vol: 0.05, delay: i * 0.11 }));
      break;
    case "warp":
      tone({ freq: 880, to: 330, dur: 0.2, type: "triangle", vol: 0.045 });
      tone({ freq: 660, to: 1320, dur: 0.2, type: "sine", vol: 0.04, delay: 0.12 });
      noise(0.12, 0.025, 1600);
      break;
    case "checkpoint":
      [659, 880].forEach((freq, i) => tone({ freq, dur: 0.14, type: "sine", vol: 0.04, delay: i * 0.09 }));
      break;
    case "1up":
      [523, 659, 784, 1047, 1319].forEach((freq, i) => tone({ freq, dur: 0.11, type: "triangle", vol: 0.04, delay: i * 0.06 }));
      break;
    case "bossJump":
      tone({ freq: 130, to: 70, dur: 0.16, type: "sawtooth", vol: 0.04 });
      noise(0.1, 0.025, 300);
      break;
    case "bossHit":
      tone({ freq: 240, to: 80, dur: 0.24, type: "square", vol: 0.06 });
      noise(0.2, 0.05, 700);
      break;
    case "bossDown":
      [440, 330, 262, 196, 131, 98].forEach((freq, i) => tone({ freq, dur: 0.22, type: "sawtooth", vol: 0.05, delay: i * 0.1 }));
      noise(0.7, 0.06, 500);
      break;
    case "clear":
      [523, 659, 784, 1047, 1319].forEach((freq, i) => tone({ freq, dur: 0.19, type: "triangle", vol: 0.05, delay: i * 0.085 }));
      break;
    case "victory":
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((freq, i) => tone({ freq, dur: 0.24, type: "triangle", vol: 0.055, delay: i * 0.11 }));
      break;
    case "gameover":
      [392, 330, 262, 196, 147].forEach((freq, i) => tone({ freq, dur: 0.26, type: "sawtooth", vol: 0.05, delay: i * 0.15 }));
      break;
    case "select":
      tone({ freq: 620, dur: 0.06, type: "triangle", vol: 0.035 });
      tone({ freq: 820, dur: 0.08, type: "triangle", vol: 0.03, delay: 0.05 });
      break;
    default:
      break;
  }
}
