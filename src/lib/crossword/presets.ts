import type { CrosswordSpec, CrosswordWord } from "./types";
import { normalizeWord } from "../word-search/generator";

export { defaultDesign, PAGE_PRESETS, FONTS, PALETTES, BORDERS, PATTERNS, paletteFor } from "../word-search/presets";

export function defaultCrosswordSpec(words: CrosswordWord[] = []): CrosswordSpec {
  return {
    title: "My Crossword",
    subtitle: "",
    maxRows: 18,
    maxCols: 18,
    words,
    // Fixed seed keeps server and first client render identical; the studio
    // randomises it after mount.
    seed: 11,
  };
}

function cleanClue(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, 220);
}

/** Accepts "WORD: clue", "WORD | clue", "WORD — clue" or a bare word per line. */
export function parseClueInput(value: string): CrosswordWord[] {
  const seen = new Set<string>();
  const words: CrosswordWord[] = [];

  for (const line of value.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const match = trimmed.match(/^(.+?)\s*(?::|\||\u2014|\u2013)\s*(.*)$/);
    const answer = normalizeWord(match ? match[1] : trimmed);
    if (answer.length < 2 || seen.has(answer)) continue;

    seen.add(answer);
    words.push({ answer, clue: cleanClue(match ? match[2] : "") });
  }

  return words;
}

export function formatClueInput(words: CrosswordWord[]): string {
  return words.map((word) => (word.clue ? `${word.answer}: ${word.clue}` : word.answer)).join("\n");
}

export type CrosswordTheme = { id: string; name: string; words: CrosswordWord[] };

export const CROSSWORD_THEMES: CrosswordTheme[] = [
  {
    id: "animals",
    name: "Animals",
    words: [
      { answer: "ELEPHANT", clue: "Largest land animal, with a trunk" },
      { answer: "PENGUIN", clue: "Flightless bird in a tuxedo" },
      { answer: "GIRAFFE", clue: "Tallest animal, with a long neck" },
      { answer: "TIGER", clue: "Big cat with orange and black stripes" },
      { answer: "RABBIT", clue: "Hopping animal with long ears" },
      { answer: "DOLPHIN", clue: "Clever marine mammal that clicks" },
      { answer: "CAMEL", clue: "Desert animal with humps" },
      { answer: "OTTER", clue: "River animal that holds hands" },
      { answer: "ZEBRA", clue: "Striped relative of the horse" },
      { answer: "PANDA", clue: "Black and white bamboo eater" },
      { answer: "EAGLE", clue: "Sharp-eyed bird of prey" },
      { answer: "KOALA", clue: "Australian tree-hugging marsupial" },
    ],
  },
  {
    id: "space",
    name: "Space",
    words: [
      { answer: "ASTRONAUT", clue: "Person who travels in space" },
      { answer: "TELESCOPE", clue: "Tool for looking at distant stars" },
      { answer: "SATURN", clue: "Planet famous for its rings" },
      { answer: "GALAXY", clue: "Vast group of stars, like the Milky Way" },
      { answer: "ORBIT", clue: "Path an object takes around a planet" },
      { answer: "ROCKET", clue: "Vehicle that launches into space" },
      { answer: "COMET", clue: "Icy body with a glowing tail" },
      { answer: "METEOR", clue: "Shooting star streaking through the sky" },
      { answer: "PLANET", clue: "Body that circles a star" },
      { answer: "MOON", clue: "Earth's natural satellite" },
      { answer: "MARS", clue: "The red planet" },
      { answer: "VENUS", clue: "Hottest planet in our solar system" },
    ],
  },
  {
    id: "kitchen",
    name: "Kitchen",
    words: [
      { answer: "SPATULA", clue: "Flat tool for flipping pancakes" },
      { answer: "BLENDER", clue: "Machine for smoothies and soups" },
      { answer: "TOASTER", clue: "Appliance that browns bread" },
      { answer: "KETTLE", clue: "Vessel for boiling water" },
      { answer: "WHISK", clue: "Tool for beating eggs" },
      { answer: "GRATER", clue: "Tool with sharp holes for cheese" },
      { answer: "OVEN", clue: "Where cakes are baked" },
      { answer: "KNIFE", clue: "Blade used for chopping" },
      { answer: "PLATE", clue: "Dish you eat from" },
      { answer: "LADLE", clue: "Long-handled spoon for soup" },
      { answer: "APRON", clue: "Cloth worn to protect your clothes" },
      { answer: "COLANDER", clue: "Bowl with holes for draining pasta" },
    ],
  },
  {
    id: "ocean",
    name: "Ocean",
    words: [
      { answer: "LIGHTHOUSE", clue: "Tower that warns ships of rocks" },
      { answer: "SEAHORSE", clue: "Fish with a curled tail and horse-like head" },
      { answer: "CORAL", clue: "Colourful reef builder" },
      { answer: "ANCHOR", clue: "Heavy hook that holds a ship in place" },
      { answer: "SANDCASTLE", clue: "Beach sculpture built with a bucket" },
      { answer: "OCTOPUS", clue: "Eight-armed sea creature" },
      { answer: "TIDE", clue: "Daily rise and fall of the sea" },
      { answer: "WAVE", clue: "Crest of water rolling to shore" },
      { answer: "SHARK", clue: "Cartilaginous predator with a fin" },
      { answer: "PEARL", clue: "Gem found inside an oyster" },
      { answer: "HARBOUR", clue: "Sheltered place where boats moor" },
      { answer: "SQUID", clue: "Sea creature with tentacles and ink" },
    ],
  },
  {
    id: "christmas",
    name: "Christmas",
    words: [
      { answer: "STOCKING", clue: "Hang it up for small gifts" },
      { answer: "SNOWMAN", clue: "Frosty figure with a carrot nose" },
      { answer: "REINDEER", clue: "Hoofed puller of Santa's sleigh" },
      { answer: "PRESENT", clue: "Wrapped gift under the tree" },
      { answer: "TINSEL", clue: "Shiny strands for the tree" },
      { answer: "MISTLETOE", clue: "Plant you kiss under" },
      { answer: "GARLAND", clue: "Festive chain of greenery" },
      { answer: "SLEIGH", clue: "Santa's snow vehicle" },
      { answer: "CAROL", clue: "Song sung door to door" },
      { answer: "SANTA", clue: "Jolly gift-bringer in red" },
      { answer: "ELF", clue: "Santa's small helper" },
      { answer: "WREATH", clue: "Ring of evergreen on the door" },
    ],
  },
];
