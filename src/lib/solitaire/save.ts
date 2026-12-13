/**
 * One save format for every card game. A saved game is stored inside a small
 * envelope with a version number, so a future rule change can refuse an old
 * save instead of loading a broken board. Saves written before the envelope
 * existed are still read once, then rewritten in the new shape.
 */

const VERSION = 1;

type Envelope<T> = { v: number; game: T };

export function loadGame<T>(
  key: string,
  parse: (raw: string | null) => T | null
): T | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;

    const data = JSON.parse(raw) as unknown;
    if (data && typeof data === "object" && "v" in data && "game" in data) {
      const envelope = data as Envelope<T>;
      if (Number(envelope.v) !== VERSION) return null;
      return parse(JSON.stringify(envelope.game));
    }

    return parse(raw);
  } catch {
    return null;
  }
}

export function storeGame<T>(key: string, game: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ v: VERSION, game }));
  } catch {
    /* A full or blocked storage must not stop the game. */
  }
}
