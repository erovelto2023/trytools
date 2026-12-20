/** Small WebAudio synth for Federation Quest. No audio files are downloaded. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicOn = false;
let musicTimer: ReturnType<typeof setTimeout> | null = null;
let musicStep = 0;
let currentTheme = 0;

type Theme = { lead: number[]; bass: number[]; step: number; type: OscillatorType };

const N = {
  D2: 73.42,
  E2: 82.41,
  G2: 98,
  A2: 110,
  B2: 123.47,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196,
  A3: 220,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392,
  A4: 440,
  B4: 493.88,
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
  G6: 1567.98,
};

// One short loop per planet, plus one for the Earth-orbit finale.
const THEMES: Theme[] = [
  {
    // Verdant Prime: bright and open.
    lead: [N.E5, N.G5, N.C6, N.G5, N.A5, N.G5, N.E5, 0, N.F5, N.A5, N.C6, N.A5, N.G5, N.E5, N.D5, 0],
    bass: [N.C3, 0, N.G3, 0, N.A2, 0, N.C3, 0, N.F3, 0, N.C3, 0, N.G3, 0, N.G2, 0],
    step: 168,
    type: "triangle",
  },
  {
    // Cryon IX: cool and slow.
    lead: [N.A5, 0, N.E5, N.F5, N.G5, 0, N.C6, N.B5, N.A5, 0, N.G5, N.E5, N.F5, N.E5, 0, 0],
    bass: [N.A2, 0, N.E3, 0, N.F3, 0, N.C3, 0, N.D3, 0, N.A2, 0, N.E3, 0, N.A2, 0],
    step: 178,
    type: "sine",
  },
  {
    // Ignis Major: fast and fiery.
    lead: [N.D5, N.F5, N.A5, N.D6, N.C6, N.A5, N.F5, N.A5, N.G5, N.B5, N.D6, N.G5, N.A5, N.F5, N.E5, N.D5],
    bass: [N.D2, N.D2 / 2 + 18.36, N.A2, 0, N.D3, 0, N.A2, 0, N.G2, 0, N.D3, 0, N.A2, 0, N.A2, 0],
    step: 150,
    type: "square",
  },
  {
    // Nimbus VII: rolling storm.
    lead: [N.G4, N.B4, N.D5, N.G5, N.F5, N.D5, N.B4, N.D5, N.E5, N.G5, N.B5, N.G5, N.A5, N.F5, N.D5, 0],
    bass: [N.G2, 0, N.D3, 0, N.E3, 0, N.B2, 0, N.C3, 0, N.G2, 0, N.D3, 0, N.G2, 0],
    step: 162,
    type: "triangle",
  },
  {
    // Ferro-5: steady machine beat.
    lead: [N.C5, N.C5, N.E5, N.G5, N.C5, N.C5, N.F5, N.E5, N.D5, N.D5, N.F5, N.A5, N.D5, N.D5, N.G5, 0],
    bass: [N.C3, 0, N.C3, 0, N.G2, 0, N.G2, 0, N.F3, 0, N.F3, 0, N.G3, 0, N.G2, 0],
    step: 156,
    type: "square",
  },
  {
    // Thalassa: flowing tides.
    lead: [N.F5, N.A5, N.C6, N.A5, N.G5, N.E5, N.C5, N.E5, N.D5, N.F5, N.A5, N.F5, N.G5, N.E5, N.D5, 0],
    bass: [N.F3, 0, N.C3, 0, N.D3, 0, N.A2, 0, N.B2, 0, N.F3, 0, N.C3, 0, N.C3, 0],
    step: 172,
    type: "sine",
  },
  {
    // Umbra Minor: crouching shadows.
    lead: [N.E5, 0, N.B4, N.E5, N.G5, N.F5, N.E5, 0, N.C5, N.E5, N.A5, N.G5, N.F5, N.D5, N.E5, 0],
    bass: [N.E2, 0, N.B2, 0, N.C3, 0, N.G2, 0, N.A2, 0, N.E2, 0, N.B2, 0, N.E2, 0],
    step: 184,
    type: "triangle",
  },
  {
    // Solaris Gate: shining and warm.
    lead: [N.C5, N.E5, N.G5, N.C6, N.E6, N.C6, N.G5, N.A5, N.B5, N.G5, N.D6, N.B5, N.C6, N.G5, N.E5, 0],
    bass: [N.C3, 0, N.G3, 0, N.A2, 0, N.E3, 0, N.F3, 0, N.C3, 0, N.G3, 0, N.G3, 0],
    step: 164,
    type: "triangle",
  },
  {
    // Mycelia: bouncy spores.
    lead: [N.D5, N.E5, N.G5, N.E5, N.A5, N.G5, N.E5, N.D5, N.B4, N.D5, N.E5, N.G5, N.A5, N.B5, N.D6, 0],
    bass: [N.D3, 0, N.A2, 0, N.E3, 0, N.A2, 0, N.B2, 0, N.G2, 0, N.D3, 0, N.A2, 0],
    step: 158,
    type: "square",
  },
  {
    // Prismia: sparkling finale road.
    lead: [N.G5, N.B5, N.D6, N.B5, N.C6, N.E6, N.G6, N.E6, N.D6, N.B5, N.G5, N.B5, N.A5, N.F5, N.G5, 0],
    bass: [N.G2, 0, N.D3, 0, N.E3, 0, N.B2, 0, N.C3, 0, N.G2, 0, N.D3, 0, N.G2, 0],
    step: 160,
    type: "triangle",
  },
  {
    // Earth Orbit: urgent final stand.
    lead: [N.E5, N.E5, N.G5, N.B5, N.A5, N.G5, N.E5, 0, N.F5, N.F5, N.A5, N.C6, N.B5, N.A5, N.F5, 0],
    bass: [N.E2, 0, N.E3, 0, N.C3, 0, N.B2, 0, N.D3, 0, N.A2, 0, N.C3, 0, N.B2, 0],
    step: 148,
    type: "square",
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

/** Picks the music theme. Pass the world number 0..9, or 10 for the finale. */
export function setMusicTheme(theme: number): void {
  currentTheme = Math.max(0, Math.min(THEMES.length - 1, Math.round(theme)));
}

function musicTick(): void {
  if (!musicOn) return;
  const theme = THEMES[currentTheme];
  const audio = getCtx();
  if (audio && audio.state === "running") {
    const i = musicStep % theme.lead.length;
    const lead = theme.lead[i];
    const bass = theme.bass[i];
    if (lead > 0) tone({ freq: lead, dur: 0.16, type: theme.type, vol: 0.013 });
    if (bass > 0) tone({ freq: bass, dur: 0.24, type: "triangle", vol: 0.024 });
    if (i % 8 === 4) noise(0.04, 0.005, 5200);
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
      tone({ freq: 300, to: 680, dur: 0.15, type: "square", vol: 0.025 });
      break;
    case "shoot":
      tone({ freq: 1320, to: 520, dur: 0.085, type: "square", vol: 0.02 });
      tone({ freq: 1760, to: 880, dur: 0.06, type: "sine", vol: 0.016, delay: 0.01 });
      break;
    case "zap":
      tone({ freq: 900, to: 180, dur: 0.16, type: "sawtooth", vol: 0.03 });
      noise(0.08, 0.022, 1900);
      break;
    case "stomp":
      tone({ freq: 420, to: 130, dur: 0.11, type: "square", vol: 0.04 });
      noise(0.08, 0.03, 1200);
      break;
    case "shard":
      tone({ freq: 1047, dur: 0.055, type: "triangle", vol: 0.028 });
      tone({ freq: 1568, dur: 0.09, type: "triangle", vol: 0.022, delay: 0.045 });
      break;
    case "core":
      [784, 988, 1175, 1568, 2093].forEach((freq, i) => tone({ freq, dur: 0.16, type: "triangle", vol: 0.045, delay: i * 0.07 }));
      tone({ freq: 2637, dur: 0.28, type: "sine", vol: 0.03, delay: 0.36 });
      break;
    case "shield":
      tone({ freq: 440, to: 880, dur: 0.18, type: "sine", vol: 0.04 });
      tone({ freq: 660, to: 1320, dur: 0.16, type: "triangle", vol: 0.035, delay: 0.06 });
      break;
    case "shieldBreak":
      tone({ freq: 760, to: 200, dur: 0.24, type: "sawtooth", vol: 0.045 });
      noise(0.16, 0.035, 1500);
      break;
    case "checkpoint":
      [659, 880, 1109].forEach((freq, i) => tone({ freq, dur: 0.14, type: "sine", vol: 0.035, delay: i * 0.08 }));
      break;
    case "hurt":
      tone({ freq: 520, to: 160, dur: 0.28, type: "sawtooth", vol: 0.045 });
      noise(0.12, 0.035, 700);
      break;
    case "die":
      [523, 392, 330, 262, 196].forEach((freq, i) => tone({ freq, dur: 0.18, type: "triangle", vol: 0.05, delay: i * 0.11 }));
      break;
    case "clear":
      [523, 659, 784, 1047, 1319].forEach((freq, i) => tone({ freq, dur: 0.19, type: "triangle", vol: 0.05, delay: i * 0.085 }));
      break;
    case "leader":
      [392, 523, 659, 784, 1047, 1319, 1568].forEach((freq, i) => tone({ freq, dur: 0.22, type: "triangle", vol: 0.05, delay: i * 0.1 }));
      tone({ freq: 2093, dur: 0.4, type: "sine", vol: 0.035, delay: 0.72 });
      break;
    case "victory":
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((freq, i) => tone({ freq, dur: 0.28, type: "triangle", vol: 0.055, delay: i * 0.12 }));
      tone({ freq: 1319, dur: 0.9, type: "sine", vol: 0.035, delay: 0.9 });
      tone({ freq: 1568, dur: 0.9, type: "sine", vol: 0.03, delay: 0.9 });
      break;
    case "gameover":
      [392, 330, 262, 196, 147].forEach((freq, i) => tone({ freq, dur: 0.26, type: "sawtooth", vol: 0.05, delay: i * 0.15 }));
      break;
    case "select":
      tone({ freq: 620, dur: 0.06, type: "triangle", vol: 0.035 });
      tone({ freq: 820, dur: 0.08, type: "triangle", vol: 0.03, delay: 0.05 });
      break;
    case "jet":
      noise(0.22, 0.03, 900);
      tone({ freq: 180, to: 520, dur: 0.22, type: "sawtooth", vol: 0.022 });
      break;
    case "warp":
      tone({ freq: 220, to: 1320, dur: 0.34, type: "sine", vol: 0.045 });
      tone({ freq: 330, to: 1760, dur: 0.3, type: "triangle", vol: 0.03, delay: 0.06 });
      noise(0.2, 0.02, 2400, 0.05);
      break;
    case "rift":
      [659, 988, 1319, 1760, 2093].forEach((freq, i) => tone({ freq, dur: 0.13, type: "triangle", vol: 0.04, delay: i * 0.055 }));
      tone({ freq: 440, to: 110, dur: 0.3, type: "sine", vol: 0.03 });
      break;
    case "asteroid":
      noise(0.2, 0.04, 340);
      tone({ freq: 160, to: 60, dur: 0.24, type: "sawtooth", vol: 0.035 });
      break;
    case "asteroidBreak":
      noise(0.14, 0.045, 900);
      tone({ freq: 340, to: 120, dur: 0.12, type: "square", vol: 0.035 });
      break;
    case "shootHeavy":
      tone({ freq: 520, to: 180, dur: 0.16, type: "sawtooth", vol: 0.03 });
      noise(0.08, 0.02, 700);
      break;
    case "weapon":
      [659, 988, 1319, 1760].forEach((freq, i) => tone({ freq, dur: 0.12, type: "square", vol: 0.032, delay: i * 0.05 }));
      break;
    case "life":
      [523, 659, 784, 1047].forEach((freq, i) => tone({ freq, dur: 0.18, type: "triangle", vol: 0.045, delay: i * 0.08 }));
      break;
    case "nova":
      noise(0.5, 0.06, 420);
      tone({ freq: 160, to: 40, dur: 0.5, type: "sawtooth", vol: 0.05 });
      [1047, 1319, 1568].forEach((freq, i) => tone({ freq, dur: 0.2, type: "triangle", vol: 0.03, delay: 0.1 + i * 0.06 }));
      break;
    case "foe":
      tone({ freq: 260, to: 140, dur: 0.1, type: "square", vol: 0.024 });
      break;
    case "foeDown":
      tone({ freq: 880, to: 440, dur: 0.07, type: "triangle", vol: 0.028 });
      break;
    case "boss":
      [98, 131, 165, 98].forEach((freq, i) => tone({ freq, dur: 0.34, type: "sawtooth", vol: 0.05, delay: i * 0.16 }));
      noise(0.5, 0.03, 180);
      break;
    case "bossDown":
      noise(0.7, 0.08, 300);
      [523, 392, 262, 131, 65].forEach((freq, i) => tone({ freq, dur: 0.3, type: "sawtooth", vol: 0.055, delay: i * 0.12 }));
      break;
    default:
      break;
  }
}
