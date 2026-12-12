import type { WordList } from "./types";

/**
 * Small built-in lists. They stay on the device and are never saved to the
 * library until the player duplicates one.
 */
export const BUILTIN_LISTS: WordList[] = [
  {
    id: "builtin-starter",
    title: "Starter five-letter words",
    description: "A friendly set of everyday words for a first custom round.",
    words: `
      BLOOM BRAVE BREAD CHAIR CLOUD CRISP DANCE DREAM EAGLE FLARE FROST GIANT
      GLOBE HONEY HOUSE IVORY JOKER KNACK LEMON LIGHT MAGIC MOUSE NOBLE NURSE
      OCEAN PIANO PLANT QUEST RIVER ROBIN SMILE STONE TIGER TRUCK VIVID WALTZ
      WHALE YOUTH ZEBRA
    `
      .trim()
      .split(/\s+/),
    createdAt: 0,
    updatedAt: 0,
    builtin: true,
  },
  {
    id: "builtin-animals",
    title: "Animal names",
    description: "Short and long animal names. Pick one word length to play.",
    words: `
      ANT BAT BEE CAT COD COW DOG EEL EMU FOX GNU HEN OWL PIG RAM YAK BEAR
      CROW DEER DUCK FROG GOAT LION MOOSE OTTER PANDA RHINO SHARK SNAKE TIGER
      WHALE ZEBRA BADGER BEAVER DONKEY FALCON MONKEY PARROT RABBIT TURTLE
    `
      .trim()
      .split(/\s+/),
    createdAt: 0,
    updatedAt: 0,
    builtin: true,
  },
];

export function builtinList(id: string): WordList | undefined {
  return BUILTIN_LISTS.find((list) => list.id === id);
}
