/** Small WebAudio synth for Space Defender 2030. No audio files are downloaded. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let masterVolume = 0.75;
let musicOn = false;
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicStep = 0;
const MUSIC_NOTES = [110, 164.81, 220, 246.94, 293.66, 246.94, 220, 164.81];

function getMaster(audio: AudioContext): GainNode {
  if (!master) {
    master = audio.createGain();
    master.gain.value = masterVolume;
    master.connect(audio.destination);
  }
  return master;
}

export function setMasterVolume(volume: number): void {
  masterVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.75));
  if (master) master.gain.value = masterVolume;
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

/** Soft looping bass pulse. Stops cleanly when turned off. */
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
      tone({ freq, dur: 0.32, type: "triangle", vol: 0.016 });
      if (musicStep % 4 === 0) tone({ freq: freq * 2, dur: 0.12, type: "sine", vol: 0.009 });
    }, 400);
  } else if (musicTimer !== null) {
    clearInterval(musicTimer);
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
    case "laser":
      tone({ freq: 880, to: 520, dur: 0.05, type: "square", vol: 0.022 });
      break;
    case "plasma":
      tone({ freq: 300, to: 140, dur: 0.12, type: "sawtooth", vol: 0.035 });
      break;
    case "spread":
      tone({ freq: 520, to: 300, dur: 0.06, type: "triangle", vol: 0.03 });
      break;
    case "seeker":
      tone({ freq: 640, to: 900, dur: 0.08, type: "sine", vol: 0.03 });
      break;
    case "rail":
      tone({ freq: 180, to: 700, dur: 0.14, type: "sawtooth", vol: 0.045 });
      noise(0.08, 0.03, 1800);
      break;
    case "missile":
      tone({ freq: 220, to: 520, dur: 0.14, type: "square", vol: 0.03 });
      noise(0.1, 0.03, 900);
      break;
    case "kill":
      noise(0.08, 0.045, 1400);
      tone({ freq: 240, to: 120, dur: 0.08, type: "square", vol: 0.022 });
      break;
    case "explode":
      noise(0.26, 0.07, 700);
      tone({ freq: 140, to: 55, dur: 0.26, type: "sawtooth", vol: 0.045 });
      break;
    case "crack":
      noise(0.12, 0.04, 2200);
      break;
    case "power":
    case "pickup":
      tone({ freq: 620, to: 980, dur: 0.14, type: "triangle", vol: 0.045 });
      tone({ freq: 1240, dur: 0.1, type: "sine", vol: 0.03, delay: 0.1 });
      break;
    case "rare":
      [660, 880, 1100, 1320].forEach((freq, i) => tone({ freq, dur: 0.14, type: "triangle", vol: 0.045, delay: i * 0.07 }));
      break;
    case "hurt":
      tone({ freq: 170, to: 70, dur: 0.22, type: "sawtooth", vol: 0.06 });
      noise(0.16, 0.05, 500);
      break;
    case "shieldbreak":
      tone({ freq: 720, to: 240, dur: 0.18, type: "triangle", vol: 0.055 });
      noise(0.1, 0.04, 2600);
      break;
    case "revive":
      [440, 660, 880, 1320].forEach((freq, i) => tone({ freq, dur: 0.16, type: "triangle", vol: 0.05, delay: i * 0.08 }));
      break;
    case "ability":
      tone({ freq: 380, to: 1100, dur: 0.24, type: "sawtooth", vol: 0.045 });
      tone({ freq: 1480, dur: 0.16, type: "sine", vol: 0.03, delay: 0.15 });
      break;
    case "empty":
      tone({ freq: 200, dur: 0.07, type: "square", vol: 0.025 });
      break;
    case "charge":
      tone({ freq: 240, to: 620, dur: 0.4, type: "sine", vol: 0.03 });
      break;
    case "sniper":
      tone({ freq: 1300, to: 220, dur: 0.2, type: "sawtooth", vol: 0.045 });
      break;
    case "warning":
      tone({ freq: 520, dur: 0.12, type: "square", vol: 0.028 });
      tone({ freq: 420, dur: 0.12, type: "square", vol: 0.028, delay: 0.16 });
      break;
    case "flare":
      noise(0.3, 0.055, 2600);
      tone({ freq: 900, to: 300, dur: 0.24, type: "sawtooth", vol: 0.03 });
      break;
    case "station":
      tone({ freq: 150, to: 90, dur: 0.16, type: "square", vol: 0.04 });
      break;
    case "boss":
      tone({ freq: 98, to: 58, dur: 0.6, type: "sawtooth", vol: 0.06 });
      tone({ freq: 147, to: 92, dur: 0.5, type: "sawtooth", vol: 0.035, delay: 0.1 });
      break;
    case "bossroar":
      tone({ freq: 72, to: 110, dur: 0.55, type: "sawtooth", vol: 0.055 });
      noise(0.4, 0.045, 300);
      break;
    case "bossfire":
      tone({ freq: 260, to: 130, dur: 0.14, type: "square", vol: 0.035 });
      break;
    case "bosslaser":
      tone({ freq: 1200, to: 200, dur: 0.26, type: "sawtooth", vol: 0.04 });
      break;
    case "bossphase":
      [330, 262, 196, 392].forEach((freq, i) => tone({ freq, dur: 0.2, type: "sawtooth", vol: 0.045, delay: i * 0.09 }));
      break;
    case "bossdown":
      [440, 330, 262, 196, 131, 98].forEach((freq, i) => tone({ freq, dur: 0.24, type: "sawtooth", vol: 0.05, delay: i * 0.1 }));
      noise(0.7, 0.07, 600);
      break;
    case "spawn":
      tone({ freq: 500, to: 260, dur: 0.16, type: "triangle", vol: 0.035 });
      break;
    case "event":
      [392, 523, 659].forEach((freq, i) => tone({ freq, dur: 0.16, type: "square", vol: 0.035, delay: i * 0.09 }));
      break;
    case "wave":
      [523, 659, 784].forEach((freq, i) => tone({ freq, dur: 0.14, type: "triangle", vol: 0.04, delay: i * 0.07 }));
      break;
    case "mission":
      [523, 659, 784, 1047, 1319].forEach((freq, i) => tone({ freq, dur: 0.2, type: "triangle", vol: 0.05, delay: i * 0.08 }));
      break;
    case "gameover":
      [440, 349, 262, 196, 131].forEach((freq, i) => tone({ freq, dur: 0.28, type: "sawtooth", vol: 0.05, delay: i * 0.15 }));
      break;
    case "start":
      tone({ freq: 392, dur: 0.12, type: "triangle", vol: 0.05 });
      tone({ freq: 587, dur: 0.16, type: "triangle", vol: 0.05, delay: 0.1 });
      tone({ freq: 784, dur: 0.2, type: "triangle", vol: 0.05, delay: 0.2 });
      break;
    case "select":
    case "buy":
    case "upgrade":
      tone({ freq: 540, dur: 0.07, type: "triangle", vol: 0.04 });
      tone({ freq: 760, dur: 0.09, type: "triangle", vol: 0.035, delay: 0.06 });
      break;
    case "rescue":
      tone({ freq: 700, dur: 0.14, type: "sine", vol: 0.035 });
      break;
    default:
      break;
  }
}
