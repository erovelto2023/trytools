/**
 * A small in-memory limiter for the play routes. One server process keeps one
 * map, so a restart clears it. That is enough for chat and moves.
 */

const hits = new Map<string, { count: number; reset: number }>();

export function overLimit(key: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();

  /* Keep the map small: drop finished windows when it grows. */
  if (hits.size > 5000) {
    for (const [entryKey, entry] of hits) {
      if (entry.reset < now) hits.delete(entryKey);
    }
  }

  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return false;
  }

  entry.count += 1;
  return entry.count > limit;
}
