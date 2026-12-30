/**
 * A small dream-symbol dictionary for the Dream Journal & Symbol Finder.
 * The meanings are common ideas to reflect on, not fixed answers. Every
 * entry ends with a question so the dreamer stays the expert on their dream.
 */
export type DreamSymbol = {
  key: string;
  label: string;
  /** Words that trigger this symbol in dream text. All lower-case. */
  words: string[];
  /** A short, gentle reflection. */
  meaning: string;
};

export const DREAM_SYMBOLS: DreamSymbol[] = [
  {
    key: "water",
    label: "Water",
    words: ["water", "swimming", "flood", "lake", "swamp", "drowning"],
    meaning:
      "Water often mirrors mood. Calm water can match a calm season; rough or rising water can match feelings that feel big. Ask: how do I feel today, and what is stirring?",
  },
  {
    key: "ocean",
    label: "Sea or ocean",
    words: ["sea", "ocean", "waves", "tide", "beach", "shore"],
    meaning:
      "The sea can stand for wide feelings or the unknown. Ask: what feels vast right now, and what would help me ride the wave instead of fight it?",
  },
  {
    key: "rain",
    label: "Rain",
    words: ["rain", "raining", "rainy", "downpour"],
    meaning: "Rain often points to release or sadness that needs room. Ask: what have I been holding back?",
  },
  {
    key: "flying",
    label: "Flying",
    words: ["fly", "flying", "flew", "floating", "soar", "soaring"],
    meaning: "Flying can show freedom, confidence or a wish to rise above a problem. Ask: where do I want more freedom?",
  },
  {
    key: "falling",
    label: "Falling",
    words: ["fall", "falling", "fell", "dropping", "slipping"],
    meaning: "Falling often shows a sense of losing control or fear of failure. Ask: what feels unsteady, and what can I steady today?",
  },
  {
    key: "teeth",
    label: "Teeth",
    words: ["teeth", "tooth", "dentist"],
    meaning: "Teeth dreams are common and often linked to stress, image or feeling heard. Ask: what am I afraid to say or lose?",
  },
  {
    key: "snake",
    label: "Snake",
    words: ["snake", "snakes", "serpent"],
    meaning: "A snake can mean change, healing or something you would rather avoid. Ask: what is changing in me, and do I welcome it?",
  },
  {
    key: "fire",
    label: "Fire",
    words: ["fire", "flames", "burning", "smoke", "ember", "embers"],
    meaning: "Fire can show strong energy, anger, passion or a need to clear things out. Ask: what is burning inside me, and how can I use that heat?",
  },
  {
    key: "house",
    label: "House or home",
    words: ["house", "home", "room", "apartment", "building", "hallway"],
    meaning: "A house often reflects your inner life. Different rooms can stand for different parts of you. Ask: which room drew my attention, and why?",
  },
  {
    key: "door",
    label: "Door",
    words: ["door", "doorway", "gate", "entrance", "exit"],
    meaning: "Doors can mean a choice, an ending or a new chance. Ask: what door is opening or closing in my waking life?",
  },
  {
    key: "key",
    label: "Key",
    words: ["key", "keys", "lock", "locked", "unlock"],
    meaning: "A key often points to a way through or a piece of understanding you already hold. Ask: what am I ready to unlock?",
  },
  {
    key: "mirror",
    label: "Mirror",
    words: ["mirror", "reflection", "reflected"],
    meaning: "A mirror can be a look at how you see yourself or how you think others see you. Ask: what do I see when I look honestly?",
  },
  {
    key: "bridge",
    label: "Bridge",
    words: ["bridge", "crossing", "crossroads"],
    meaning: "Bridges often show a change or a link between two parts of life. Ask: what am I moving between right now?",
  },
  {
    key: "stairs",
    label: "Stairs or ladder",
    words: ["stairs", "staircase", "steps", "ladder", "climbing"],
    meaning: "Stairs can stand for effort, progress or levels of feeling. Ask: am I climbing, stuck or going down, and what is that like for me?",
  },
  {
    key: "road",
    label: "Road or path",
    words: ["road", "path", "street", "journey", "direction"],
    meaning: "A road can show where life feels to be heading, and how much choice you feel. Ask: where am I going, and who is with me?",
  },
  {
    key: "forest",
    label: "Forest or trees",
    words: ["forest", "trees", "tree", "woods", "jungle"],
    meaning: "Trees and forests can mean growth, roots or feeling lost among many things. Ask: what is growing, and what is blocking the view?",
  },
  {
    key: "mountain",
    label: "Mountain",
    words: ["mountain", "hill", "cliff", "peak"],
    meaning: "A mountain often stands for a goal, a challenge or a wider view. Ask: what am I trying to climb, and what would help?",
  },
  {
    key: "moon",
    label: "Moon",
    words: ["moon", "moonlight", "moonlit"],
    meaning: "The moon can point to cycles, quiet feelings or things that change in the dark. Ask: what is changing slowly, and how do I feel about it?",
  },
  {
    key: "sun",
    label: "Sun",
    words: ["sun", "sunrise", "sunset", "sunlight", "daylight"],
    meaning: "The sun can mean warmth, hope, energy or being seen clearly. Ask: where do I want more light in my life?",
  },
  {
    key: "stars",
    label: "Stars and sky",
    words: ["star", "stars", "sky", "constellation"],
    meaning: "The night sky can hold wonder, wishes or a feeling of being small. Ask: what am I hoping for?",
  },
  {
    key: "baby",
    label: "Baby",
    words: ["baby", "infant", "newborn", "pregnant"],
    meaning: "A baby often means a new start, a tender part of you or a project that needs care. Ask: what new thing needs looking after?",
  },
  {
    key: "child",
    label: "Child",
    words: ["child", "children", "kid", "kids", "childhood"],
    meaning: "A child can reflect memory, play or a younger part of you with needs. Ask: what does the child in the dream need?",
  },
  {
    key: "death",
    label: "Death or funeral",
    words: ["death", "dead", "dying", "died", "grave", "funeral"],
    meaning: "In dreams, death usually means an ending or change, not a real death. Ask: what chapter is ending in me?",
  },
  {
    key: "wedding",
    label: "Wedding or marriage",
    words: ["wedding", "marriage", "married", "bride", "groom"],
    meaning: "A wedding often shows a promise, a bond or two parts of your life coming together. Ask: what am I joining or committing to?",
  },
  {
    key: "exam",
    label: "School or exam",
    words: ["exam", "test", "school", "classroom", "teacher", "study"],
    meaning: "Exam dreams are common and often show pressure or fear of being judged. Ask: where do I feel tested right now?",
  },
  {
    key: "chase",
    label: "Being chased",
    words: ["chase", "chased", "chasing", "running away", "hiding"],
    meaning: "Being chased often points to a problem or feeling you would rather avoid. Ask: what am I running from, and could I turn and face it slowly?",
  },
  {
    key: "lost",
    label: "Being lost",
    words: ["lost", "maze", "searching", "confused", "can't find"],
    meaning: "Being lost can match a season of uncertainty or a decision that feels unclear. Ask: what am I looking for, and what is one small clue?",
  },
  {
    key: "naked",
    label: "Naked or undressed",
    words: ["naked", "nude", "undressed"],
    meaning: "This dream can show feeling exposed, unprepared or free of hiding. Ask: where do I feel seen or unprotected at the moment?",
  },
  {
    key: "money",
    label: "Money",
    words: ["money", "coins", "gold", "wallet", "treasure", "cash"],
    meaning: "Money can stand for value, security or what you feel you deserve. Ask: what feels precious or scarce in my life?",
  },
  {
    key: "food",
    label: "Food or eating",
    words: ["food", "eating", "meal", "cooking", "hungry", "feast"],
    meaning: "Food can be about comfort, hunger for something, or care for yourself. Ask: what am I hungry for, in body or heart?",
  },
  {
    key: "bird",
    label: "Bird",
    words: ["bird", "birds", "feather", "feathers", "wings"],
    meaning: "Birds can mean freedom, news or a thought that wants to rise. Ask: what message or wish is lifting?",
  },
  {
    key: "fish",
    label: "Fish",
    words: ["fish", "fishes", "fishing", "underwater"],
    meaning: "Fish can point to deep feelings, hidden ideas or things just below the surface. Ask: what is moving under my surface?",
  },
  {
    key: "spider",
    label: "Spider",
    words: ["spider", "spiders", "web", "cobweb"],
    meaning: "A spider can show a fear, a feeling of being caught, or careful patience. Ask: what is weaving around me, and is it mine?",
  },
  {
    key: "dog",
    label: "Dog",
    words: ["dog", "dogs", "puppy", "puppies"],
    meaning: "Dogs often stand for loyalty, friendship or protection. Ask: who or what makes me feel safe and loyal?",
  },
  {
    key: "cat",
    label: "Cat",
    words: ["cat", "cats", "kitten", "kittens"],
    meaning: "Cats can show independence, quiet knowing or a need for space. Ask: what part of me wants to be alone or trusted?",
  },
  {
    key: "car",
    label: "Car",
    words: ["car", "cars", "driving", "drive", "truck"],
    meaning: "A car often shows how much control you feel over the direction of your life. Ask: who is driving, and where are we going?",
  },
  {
    key: "train",
    label: "Train or station",
    words: ["train", "trains", "station", "railway", "tracks"],
    meaning: "A train can mean a path that follows a fixed direction, or a chance you do not want to miss. Ask: am I on the right track?",
  },
  {
    key: "plane",
    label: "Plane",
    words: ["plane", "airplane", "airport", "flight"],
    meaning: "A plane can show a big step, a wish to get away or a view from higher up. Ask: what big step am I preparing for?",
  },
  {
    key: "clock",
    label: "Clock or time",
    words: ["clock", "watch", "late", "deadline"],
    meaning: "Clocks and lateness often show worry about time or pressure to keep up. Ask: where am I rushing, and does it truly need haste?",
  },
  {
    key: "blood",
    label: "Blood",
    words: ["blood", "bleeding", "wound", "injury"],
    meaning: "Blood can point to strong life energy, hurt or something that feels close to the bone. Ask: what is sore or full of life in me?",
  },
  {
    key: "hair",
    label: "Hair",
    words: ["hair", "haircut", "bald", "comb"],
    meaning: "Hair often shows how you feel about your image or strength. Ask: what worries or pleases me about how I appear?",
  },
  {
    key: "garden",
    label: "Garden or flowers",
    words: ["garden", "flower", "flowers", "plant", "plants", "growing"],
    meaning: "A garden can mean care, patience and what you are growing in life. Ask: what needs watering, and what needs room to grow?",
  },
  {
    key: "ghost",
    label: "Ghost",
    words: ["ghost", "spirit", "haunted", "presence"],
    meaning: "A ghost can stand for the past, a memory or a fear that still visits. Ask: what from the past is asking for attention?",
  },
  {
    key: "angel",
    label: "Angel",
    words: ["angel", "angels", "divine", "guardian"],
    meaning: "An angel can show comfort, guidance or hope in a hard season. Ask: what help do I most want to feel near me?",
  },
  {
    key: "crown",
    label: "Crown or royal",
    words: ["crown", "king", "queen", "throne", "royal"],
    meaning: "A crown can mean responsibility, pride or the wish to be valued. Ask: where do I want to be respected or take charge?",
  },
  {
    key: "book",
    label: "Book",
    words: ["book", "books", "reading", "library", "writing"],
    meaning: "A book can point to learning, your story or something not yet finished. Ask: what chapter of my story am I in?",
  },
  {
    key: "letter",
    label: "Letter or message",
    words: ["letter", "letters", "mail", "note", "message"],
    meaning: "A letter can be news, a message you need to hear or words left unsaid. Ask: who is this message from, or for?",
  },
  {
    key: "ring",
    label: "Ring",
    words: ["ring", "rings", "jewelry", "jewellery"],
    meaning: "A ring can mean a promise, a cycle or something you value. Ask: what promise or cycle matters to me now?",
  },
  {
    key: "storm",
    label: "Storm",
    words: ["storm", "thunder", "lightning", "tornado", "hurricane"],
    meaning: "A storm can show strong feelings or trouble that feels close. Ask: what is brewing, and where is my shelter?",
  },
  {
    key: "cave",
    label: "Cave or tunnel",
    words: ["cave", "tunnel", "underground", "basement", "dark place"],
    meaning: "A cave can mean going inward, hiding or finding something hidden. Ask: what do I find when I sit with myself?",
  },
  {
    key: "phone",
    label: "Phone",
    words: ["phone", "calling", "call", "texting"],
    meaning: "A phone can show a need to connect or a message you are waiting for. Ask: who do I want to reach, or who do I hope will call?",
  },
  {
    key: "window",
    label: "Window",
    words: ["window", "windows", "looking out"],
    meaning: "A window can mean looking at life from a little distance, or hope of what is next. Ask: what do I see ahead, and how do I feel looking?",
  },
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Symbols whose words appear in the dream text, in dictionary order. */
export function findSymbolsInText(text: string): DreamSymbol[] {
  const lower = text.toLowerCase();
  if (lower.trim().length < 3) return [];
  return DREAM_SYMBOLS.filter((symbol) =>
    symbol.words.some((word) => new RegExp(`\\b${escapeRegExp(word)}\\b`).test(lower))
  );
}

/** Symbols that match a search word in the label, trigger words or meaning. */
export function searchSymbols(query: string): DreamSymbol[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return DREAM_SYMBOLS.filter(
    (symbol) =>
      symbol.label.toLowerCase().includes(q) ||
      symbol.words.some((word) => word.includes(q) || q.includes(word)) ||
      symbol.meaning.toLowerCase().includes(q)
  );
}
