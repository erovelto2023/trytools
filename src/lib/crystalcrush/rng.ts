/** Small deterministic random helpers shared by the level builder and engine. */

export function hashString(text: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

/** A random function that keeps its state visible so a game can be saved and restored. */
export type Rng = (() => number) & { state: number };

export function mulberry32(seed: number): Rng {
  const rng = () => {
    rng.state = (rng.state + 0x6d2b79f5) >>> 0;
    let t = rng.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.state = (seed >>> 0) || 1;
  return rng;
}

export function pickIndex(rng: () => number, length: number): number {
  if (length <= 0) return -1;
  return Math.min(length - 1, Math.floor(rng() * length));
}

export function shuffleWithRng<T>(list: T[], rng: () => number): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}
