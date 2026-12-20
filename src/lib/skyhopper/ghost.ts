/**
 * Skyhopper 2030 — daily challenge and ghost replay helpers. Pure data code:
 * no DOM and no React here.
 */

export const GHOST_HZ = 20;
export const GHOST_MAX_SAMPLES = 4000; // 200 seconds at 20 samples per second

export type Ghost = { date: string; level: number; time: number; samples: number[] };
export type GhostPose = { x: number; y: number; big: boolean; facing: 1 | -1; onGround: boolean };

/** Local date key in YYYY-MM-DD form. */
export function dayKey(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Whole days since 1970-01-01 for a YYYY-MM-DD key. */
export function dayNumber(key: string): number {
  const parts = key.split("-").map((n) => Math.round(Number(n)));
  const [y, m, d] = parts;
  if (parts.length !== 3 || !Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return 1;
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Today's daily level (1..levelCount). The same day always gives the same level. */
export function dailyLevel(key: string, levelCount: number): number {
  const count = Math.max(1, Math.round(levelCount));
  const n = dayNumber(key);
  const mixed = Math.imul(n ^ 0x5f3759df, 2654435761) >>> 0;
  return (mixed % count) + 1;
}

/** Packs one player pose into the sample array. Flags: 1 big, 2 facing right, 4 on ground. */
export function packPose(samples: number[], x: number, y: number, big: boolean, facing: number, onGround: boolean): void {
  if (samples.length / 3 >= GHOST_MAX_SAMPLES) return;
  const flags = (big ? 1 : 0) | (facing > 0 ? 2 : 0) | (onGround ? 4 : 0);
  samples.push(Math.round(x), Math.round(y), flags);
}

/** Returns the ghost pose at time t (seconds), or null before the start or after the end. */
export function ghostPoseAt(samples: number[], t: number): GhostPose | null {
  const count = Math.floor(samples.length / 3);
  if (count === 0 || !Number.isFinite(t) || t <= 0) return null;
  const f = t * GHOST_HZ;
  const i = Math.floor(f);
  if (i >= count) return null;
  const k = Math.min(1, f - i);
  const a = i * 3;
  const b = Math.min(count - 1, i + 1) * 3;
  const x = samples[a] + (samples[b] - samples[a]) * k;
  const y = samples[a + 1] + (samples[b + 1] - samples[a + 1]) * k;
  const flags = samples[a + 2];
  return { x, y, big: (flags & 1) !== 0, facing: (flags & 2) !== 0 ? 1 : -1, onGround: (flags & 4) !== 0 };
}

/** Never trusts saved ghost data. */
export function sanitizeGhost(raw: unknown): Ghost | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  if (typeof src.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(src.date)) return null;
  const level = Math.round(Number(src.level));
  const time = Number(src.time);
  if (!Number.isFinite(level) || level < 1 || level > 999 || !Number.isFinite(time) || time <= 0 || time > 3600) return null;
  if (!Array.isArray(src.samples)) return null;
  const samples: number[] = [];
  const max = Math.min(src.samples.length, GHOST_MAX_SAMPLES * 3);
  for (let i = 0; i + 2 < max; i += 3) {
    const x = Number(src.samples[i]);
    const y = Number(src.samples[i + 1]);
    const f = Number(src.samples[i + 2]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(f)) break;
    samples.push(Math.round(x), Math.round(y), Math.max(0, Math.min(7, Math.round(f))));
  }
  if (samples.length < 3) return null;
  return { date: src.date, level, time, samples };
}
