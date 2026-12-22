/**
 * Short sounds made with the Web Audio API, so the game needs no audio files.
 * Every call is safe in a browser that blocks audio or has no AudioContext.
 */

export type DiceBingoSound = "roll" | "mark" | "bonus" | "turn" | "win" | "click";

let audio: AudioContext | null = null;

function getAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audio) audio = new Ctor();
  return audio;
}

function note(
  ctx: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  type: OscillatorType,
  volume: number
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

export function playDiceSound(name: DiceBingoSound, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudio();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;

    if (name === "roll") {
      for (let index = 0; index < 6; index += 1) {
        note(ctx, 250 - index * 22, now + index * 0.055, 0.045, "square", 0.035);
      }
      return;
    }
    if (name === "mark") {
      note(ctx, 660, now, 0.09, "triangle", 0.07);
      note(ctx, 990, now + 0.07, 0.12, "triangle", 0.06);
      return;
    }
    if (name === "bonus") {
      [523, 659, 880].forEach((frequency, index) => {
        note(ctx, frequency, now + index * 0.08, 0.16, "triangle", 0.075);
      });
      return;
    }
    if (name === "turn") {
      note(ctx, 392, now, 0.11, "sine", 0.05);
      return;
    }
    if (name === "click") {
      note(ctx, 220, now, 0.05, "square", 0.03);
      return;
    }
    if (name === "win") {
      [523, 659, 784, 1047, 1319, 1568].forEach((frequency, index) => {
        note(ctx, frequency, now + index * 0.105, 0.24, "triangle", 0.085);
        note(ctx, frequency / 2, now + index * 0.105, 0.24, "sine", 0.035);
      });
      [523, 659, 784, 1047].forEach((frequency) => {
        note(ctx, frequency, now + 0.68, 0.8, "triangle", 0.055);
      });
    }
  } catch {
    /* Sound is a bonus, not a requirement. */
  }
}
