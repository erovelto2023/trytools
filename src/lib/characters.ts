/**
 * The studio cast: fictional television presenters who fill the squares of a
 * Hustle Squares board. The portraits are original art, not real people.
 *
 * The cast is picked from the room code, so both players see the same nine
 * people in the same squares without storing anything extra in the room.
 */

export type Character = {
  id: string;
  name: string;
  /** What this person does on the fictional channel. */
  role: string;
  /** Public path of the portrait, 512 by 512. */
  image: string;
  /** A colour for the small ring around the portrait. */
  accent: string;
};

export const CHARACTERS: Character[] = [
  {
    id: "nadia-vale",
    name: "Nadia Vale",
    role: "News anchor",
    image: "/characters/nadia-vale.webp",
    accent: "#f5b94a",
  },
  {
    id: "theo-marsh",
    name: "Theo Marsh",
    role: "Talk show host",
    image: "/characters/theo-marsh.webp",
    accent: "#ff8a5c",
  },
  {
    id: "gus-delgado",
    name: "Gus Delgado",
    role: "Morning show host",
    image: "/characters/gus-delgado.webp",
    accent: "#f6d35a",
  },
  {
    id: "priya-raman",
    name: "Priya Raman",
    role: "Startup founder",
    image: "/characters/priya-raman.webp",
    accent: "#4ade80",
  },
  {
    id: "elena-cruz",
    name: "Elena Cruz",
    role: "Studio doctor",
    image: "/characters/elena-cruz.webp",
    accent: "#7dd3fc",
  },
  {
    id: "rosa-lindqvist",
    name: "Rosa Lindqvist",
    role: "Business presenter",
    image: "/characters/rosa-lindqvist.webp",
    accent: "#fbcfe8",
  },
  {
    id: "danny-fleet",
    name: "Danny Fleet",
    role: "Tech vlogger",
    image: "/characters/danny-fleet.webp",
    accent: "#a5b4fc",
  },
  {
    id: "victor-hale",
    name: "Victor Hale",
    role: "Finance editor",
    image: "/characters/victor-hale.webp",
    accent: "#93c5fd",
  },
  {
    id: "ruth-ellery",
    name: "Ruth Ellery",
    role: "Radio host",
    image: "/characters/ruth-ellery.webp",
    accent: "#d8b4fe",
  },
  {
    id: "amara-bell",
    name: "Amara Bell",
    role: "Chat show host",
    image: "/characters/amara-bell.webp",
    accent: "#fbbf24",
  },
  {
    id: "marcus-reed",
    name: "Marcus Reed",
    role: "Sports desk",
    image: "/characters/marcus-reed.webp",
    accent: "#60a5fa",
  },
  {
    id: "serena-thorne",
    name: "Serena Thorne",
    role: "Midnight show host",
    image: "/characters/serena-thorne.webp",
    accent: "#c084fc",
  },
  {
    id: "rowan-kestrel",
    name: "Rowan Kestrel",
    role: "Forest mage",
    image: "/characters/rowan-kestrel.webp",
    accent: "#4ade80",
  },
  {
    id: "willow-ash",
    name: "Willow Ash",
    role: "Hedge witch",
    image: "/characters/willow-ash.webp",
    accent: "#86efac",
  },
  {
    id: "raven-cross",
    name: "Raven Cross",
    role: "Night witch",
    image: "/characters/raven-cross.webp",
    accent: "#a78bfa",
  },
  {
    id: "nex-studio",
    name: "Nex",
    role: "Studio AI",
    image: "/characters/nex-studio.webp",
    accent: "#38bdf8",
  },
];

/** One character by id, or null for an unknown or empty id. */
export function characterById(id: string | null | undefined): Character | null {
  if (!id) return null;
  return CHARACTERS.find((person) => person.id === id) ?? null;
}

/** A character for a seat, such as a computer opponent. */
export function randomCharacter(random: () => number = Math.random): Character {
  return CHARACTERS[Math.min(CHARACTERS.length - 1, Math.floor(random() * CHARACTERS.length))];
}

/** A small stable hash, so the same code always gives the same cast. */
function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

/** A seeded random number generator, so every browser gets the same shuffle. */
function seeded(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Nine characters for a new board, in no set order. Seated faces are left out. */
export function pickCast(exclude: readonly string[] = []): string[] {
  const people = CHARACTERS.filter((person) => !exclude.includes(person.id));
  const random = seeded(Date.now() >>> 0);
  for (let i = people.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [people[i], people[j]] = [people[j], people[i]];
  }
  return people.slice(0, 9).map((person) => person.id);
}

/**
 * Swaps a seated character out of a saved cast, for a guest who joins after the
 * room opens with a character that is already on the board.
 */
export function swapInCast(
  cast: readonly string[],
  seat: string,
  blocked: readonly string[] = []
): string[] {
  if (!seat || !cast.includes(seat)) return [...cast];
  const spare = CHARACTERS.filter(
    (person) => !cast.includes(person.id) && !blocked.includes(person.id)
  );
  if (!spare.length) return [...cast];
  const next = spare[Math.floor(Math.random() * spare.length)].id;
  return cast.map((id) => (id === seat ? next : id));
}

/**
 * The nine people on the board for a room that saved no cast, one per square.
 * The characters that sit at the table are left out.
 */
export function castFor(code: string, exclude: readonly string[] = []): Character[] {
  const people = [...CHARACTERS];
  const random = seeded(hash(code));
  for (let i = people.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [people[i], people[j]] = [people[j], people[i]];
  }
  return people.filter((person) => !exclude.includes(person.id)).slice(0, 9);
}
