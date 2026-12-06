import type {
  BorderStyle,
  DecorativePattern,
  DesignSpec,
  PagePreset,
  PagePresetId,
  PaletteId,
  PuzzleSpec,
} from "./types";

export const PAGE_PRESETS: PagePreset[] = [
  { id: "5x6", label: '5" × 6"', width: 5, height: 6 },
  { id: "6x9", label: '6" × 9"', width: 6, height: 9 },
  { id: "8x8", label: '8" × 8"', width: 8, height: 8 },
  { id: "8x10", label: '8" × 10"', width: 8, height: 10 },
  { id: "letter", label: '8.5" × 11" (Letter)', width: 8.5, height: 11 },
  { id: "a4", label: "A4 (210 × 297 mm)", width: 8.27, height: 11.69 },
  { id: "a5", label: "A5 (148 × 210 mm)", width: 5.83, height: 8.27 },
];

export function presetFor(id: PagePresetId): PagePreset {
  return PAGE_PRESETS.find((preset) => preset.id === id) ?? PAGE_PRESETS[4];
}

export const PALETTES: Record<PaletteId, { label: string; colors: string[] }> = {
  pastel: {
    label: "Pastel (like a printed puzzle book)",
    colors: ["#a9d977", "#ffe680", "#ff9fc0", "#8fd3f4", "#b4a7d6", "#c8a279"],
  },
  vivid: {
    label: "Vivid classroom",
    colors: ["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#6366f1", "#d946ef"],
  },
  ocean: {
    label: "Ocean",
    colors: ["#0ea5e9", "#14b8a6", "#6366f1", "#0891b2", "#22d3ee", "#2563eb"],
  },
  sunset: {
    label: "Sunset",
    colors: ["#f97316", "#ef4444", "#ec4899", "#f59e0b", "#8b5cf6", "#fb7185"],
  },
  forest: {
    label: "Forest",
    colors: ["#166534", "#4d7c0f", "#15803d", "#65a30d", "#0f766e", "#3f6212"],
  },
  mono: { label: "Black & white", colors: ["#111111"] },
};

export function paletteFor(palette: PaletteId): string[] {
  return (PALETTES[palette] ?? PALETTES.pastel).colors;
}

export const BORDERS: { value: BorderStyle; label: string }[] = [
  { value: "none", label: "None" },
  { value: "frame", label: "Thin frame" },
  { value: "double", label: "Double frame" },
  { value: "rounded", label: "Rounded frame" },
  { value: "dots", label: "Dotted edge" },
  { value: "waves", label: "Wavy edges" },
  { value: "chevrons", label: "Chevron edges" },
];

export const PATTERNS: { value: DecorativePattern; label: string }[] = [
  { value: "mandala", label: "Mandala" },
  { value: "petals", label: "Flower petals" },
  { value: "bubbles", label: "Bubbles" },
  { value: "stars", label: "Stars" },
  { value: "confetti", label: "Confetti" },
  { value: "waves", label: "Waves" },
];

export const FONTS: { value: DesignSpec["font"]; label: string }[] = [
  { value: "helvetica", label: "Sans (Helvetica)" },
  { value: "times", label: "Serif (Times)" },
  { value: "courier", label: "Typewriter (Courier)" },
];

export function defaultDesign(): DesignSpec {
  return {
    pagePreset: "letter",
    landscape: false,
    background: "#ffffff",
    backgroundImage: "",
    backgroundImageOpacity: 0.2,
    palette: "pastel",
    border: "rounded",
    borderColor: "#1f2937",
    font: "helvetica",
    titleColor: "#0f172a",
    gridColor: "#0f172a",
    gridLines: false,
    letterCase: "upper",
    solutionStyle: "highlight",
    colorizeWordList: true,
    watermarkText: "",
    watermarkOpacity: 0.12,
    watermarkImage: "",
    headerImage: "",
    headerImageHeight: 1,
    footerText: "",
    pageNumbers: true,
    showWordList: true,
    wordListColumns: 0,
    titleScale: 1,
    showInstructions: false,
    instructionsText: "Find each word in the grid. Words can run across, down and diagonally.",
    showMysteryAnswers: true,
  };
}

export function defaultSpec(words: string[] = []): PuzzleSpec {
  return {
    title: "My Word Search",
    subtitle: "",
    rows: 12,
    cols: 12,
    words,
    mysteryWords: [],
    shape: { kind: "rectangle" },
    allowReverse: true,
    allowDiagonals: true,
    allowSharedLetters: true,
    // Fixed seed so the server and the browser render the same first puzzle;
    // the maker randomises it after mount and whenever "New layout" is pressed.
    seed: 7,
  };
}

export type WordTheme = { id: string; name: string; words: string[] };

export const WORD_THEMES: WordTheme[] = [
  {
    id: "travel",
    name: "Travel",
    words: [
      "AIRPORT", "AIRPLANE", "BEACH", "FLIGHT", "FUN", "HOLIDAY", "HOTEL", "MOTEL",
      "PACK", "PASSPORT", "POOL", "RELAX", "SUNSHINE", "TICKET", "TRAVEL", "TRIP",
      "VACATION", "WINDOW",
    ],
  },
  {
    id: "bugs",
    name: "Bugs & insects",
    words: [
      "ANT", "BEE", "BUG", "CRAWL", "CRICKET", "EGGS", "FLY", "LEGS", "MOTH", "SPIDER",
      "WASP", "WINGS", "BEETLE", "LADYBUG", "CATERPILLAR", "DRAGONFLY",
    ],
  },
  {
    id: "school",
    name: "School",
    words: [
      "PENCIL", "RULER", "ERASER", "TEACHER", "CLASS", "HOMEWORK", "LIBRARY", "SCIENCE",
      "MATH", "READING", "SPELLING", "BACKPACK", "CRAYON", "DESK", "LESSON", "QUIZ",
    ],
  },
  {
    id: "christmas",
    name: "Christmas",
    words: [
      "SANTA", "REINDEER", "SNOW", "STOCKING", "PRESENT", "TINSEL", "HOLLY", "ANGEL",
      "CANDLE", "MISTLETOE", "SLEIGH", "ELF", "GARLAND", "COOKIE", "WINTER", "STAR",
    ],
  },
  {
    id: "halloween",
    name: "Halloween",
    words: [
      "GHOST", "PUMPKIN", "WITCH", "BAT", "CANDY", "SPOOKY", "COSTUME", "SKELETON",
      "VAMPIRE", "CAULDRON", "ZOMBIE", "SPIDER", "MOON", "HAUNTED", "TRICK", "TREAT",
    ],
  },
  {
    id: "space",
    name: "Space",
    words: [
      "PLANET", "ROCKET", "GALAXY", "COMET", "ORBIT", "SATURN", "MARS", "MOON", "STAR",
      "TELESCOPE", "ASTRONAUT", "NEBULA", "METEOR", "SUN", "EARTH", "LAUNCH",
    ],
  },
  {
    id: "animals",
    name: "Animals",
    words: [
      "ELEPHANT", "GIRAFFE", "TIGER", "MONKEY", "ZEBRA", "LION", "PANDA", "DOLPHIN",
      "RABBIT", "TURTLE", "PENGUIN", "KOALA", "OTTER", "CAMEL", "HORSE", "BEAR",
    ],
  },
  {
    id: "food",
    name: "Food",
    words: [
      "PIZZA", "PASTA", "BURGER", "SALAD", "SOUP", "BREAD", "CHEESE", "APPLE", "BANANA",
      "ORANGE", "COOKIE", "CAKE", "HONEY", "BUTTER", "PEPPER", "NOODLE",
    ],
  },
  {
    id: "summer",
    name: "Summer",
    words: [
      "SUNSHINE", "POPSICLE", "SWIM", "BEACH", "SANDCASTLE", "SUNSCREEN", "PICNIC",
      "GARDEN", "SPRINKLER", "ICE CREAM", "FLIP FLOPS", "VACATION", "SAILBOAT", "CAMPER",
      "LEMONADE", "SUNGLASSES",
    ],
  },
  {
    id: "kindness",
    name: "Kindness",
    words: [
      "FRIEND", "HELPFUL", "SHARE", "SMILE", "CARING", "LISTEN", "THANK YOU", "PATIENCE",
      "HONEST", "RESPECT", "GENEROUS", "CHEER", "SUPPORT", "WELCOME", "FORGIVE", "GRATEFUL",
    ],
  },
  {
    id: "body",
    name: "Human body",
    words: [
      "HEART", "BRAIN", "LUNGS", "MUSCLE", "BONE", "STOMACH", "KIDNEY", "SKIN", "BLOOD",
      "SPINE", "SHOULDER", "FINGER", "KNEE", "ELBOW", "LIVER", "NERVE",
    ],
  },
  {
    id: "weather",
    name: "Weather",
    words: [
      "RAINBOW", "THUNDER", "LIGHTNING", "CLOUD", "BREEZE", "STORM", "SNOWFLAKE", "SUNNY",
      "FOGGY", "HAIL", "HUMID", "DRIZZLE", "TORNADO", "FROST", "SHOWER", "WINDY",
    ],
  },
];
