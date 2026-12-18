/** Small WebAudio synth for Neon Shift. No audio files are downloaded. */

let ctx: AudioContext | null = null;
let musicStep = 0;
let musicNext = 0;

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

function tone({ freq, to, dur = 0.1, type = "square", vol = 0.045, delay = 0 }: ToneOptions): void {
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
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  } catch {
    /* Audio failures must never stop the game. */
  }
}

const COLLECT_NOTES = [520, 660, 580, 720, 610];

export function playSfx(name: string): void {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === "suspended") void audio.resume().catch(() => {});
  switch (name) {
    case "collect":
      tone({ freq: COLLECT_NOTES[musicStep % COLLECT_NOTES.length], dur: 0.055, vol: 0.035 });
      musicStep++;
      break;
    case "core":
      tone({ freq: 280, to: 760, dur: 0.28, type: "sawtooth", vol: 0.05 });
      break;
    case "power":
      tone({ freq: 620, to: 980, dur: 0.14, type: "triangle", vol: 0.05 });
      tone({ freq: 980, dur: 0.12, type: "triangle", vol: 0.04, delay: 0.1 });
      break;
    case "ability":
      tone({ freq: 440, to: 880, dur: 0.22, type: "triangle", vol: 0.055 });
      break;
    case "dash":
      tone({ freq: 900, to: 220, dur: 0.18, type: "sawtooth", vol: 0.04 });
      break;
    case "eat":
      tone({ freq: 400, to: 1000, dur: 0.16, type: "square", vol: 0.05 });
      break;
    case "stun":
      tone({ freq: 520, to: 260, dur: 0.16, type: "triangle", vol: 0.045 });
      break;
    case "purge":
      tone({ freq: 300, to: 180, dur: 0.08, type: "triangle", vol: 0.03 });
      break;
    case "hit":
      tone({ freq: 420, to: 90, dur: 0.4, type: "sawtooth", vol: 0.07 });
      break;
    case "clear":
      [523, 659, 784, 1047].forEach((freq, i) =>
        tone({ freq, dur: 0.16, type: "triangle", vol: 0.055, delay: i * 0.09 })
      );
      break;
    case "victory":
      [523, 659, 784, 1047, 1319].forEach((freq, i) =>
        tone({ freq, dur: 0.22, type: "triangle", vol: 0.05, delay: i * 0.1 })
      );
      break;
    case "boss":
      tone({ freq: 110, to: 70, dur: 0.4, type: "sawtooth", vol: 0.06 });
      break;
    case "portal":
      tone({ freq: 760, to: 1600, dur: 0.18, type: "sine", vol: 0.045 });
      break;
    case "terminal":
      tone({ freq: 880, dur: 0.09, type: "square", vol: 0.04 });
      tone({ freq: 1320, dur: 0.12, type: "square", vol: 0.035, delay: 0.08 });
      break;
    case "start":
      tone({ freq: 392, dur: 0.12, type: "triangle", vol: 0.05 });
      tone({ freq: 587, dur: 0.18, type: "triangle", vol: 0.05, delay: 0.1 });
      break;
    case "gameover":
      [440, 330, 247, 165].forEach((freq, i) =>
        tone({ freq, dur: 0.26, type: "sawtooth", vol: 0.05, delay: i * 0.14 })
      );
      break;
    case "select":
      tone({ freq: 660, dur: 0.05, type: "square", vol: 0.03 });
      break;
    default:
      break;
  }
}

const MUSIC_BASS = [110, 110, 146.8, 110, 130.8, 110, 164.8, 146.8];
const MUSIC_LEAD = [440, 0, 523.3, 0, 587.3, 0, 659.3, 587.3];

export function tickMusic(now: number, intense: boolean): void {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === "suspended") return;
  if (musicNext < now - 0.5) musicNext = now;
  let guard = 0;
  while (now >= musicNext && guard++ < 3) {
    const step = musicStep % MUSIC_BASS.length;
    tone({
      freq: MUSIC_BASS[step] * (intense ? 1.5 : 1),
      dur: 0.2,
      type: "triangle",
      vol: intense ? 0.04 : 0.028,
      delay: 0,
    });
    if (intense || step % 2 === 0) {
      const freq = MUSIC_LEAD[step];
      if (freq > 0) {
        tone({ freq: freq * (intense ? 2 : 1), dur: 0.1, type: "sine", vol: 0.018 });
      }
    }
    musicStep++;
    musicNext += 0.27;
  }
}

export function resetMusic(): void {
  musicNext = 0;
}
