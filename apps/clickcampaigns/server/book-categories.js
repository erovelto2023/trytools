// A constrained, current reference of Amazon.com print "Books" shelves.
// Compiled from Amazon's public store tree and the KDP category guidance
// (July 2026). It is deliberately conservative: only paths we can place in the
// live tree are listed, and the KDP selector remains the final authority.
// The model must choose from this list, never recall a path from memory.

export const CATEGORY_REFERENCE = [
  // Fiction
  "Books > Literature & Fiction",
  "Books > Literature & Fiction > Action & Adventure",
  "Books > Literature & Fiction > Classics",
  "Books > Literature & Fiction > Contemporary",
  "Books > Literature & Fiction > Dramas & Plays",
  "Books > Literature & Fiction > Essays & Correspondence",
  "Books > Literature & Fiction > Historical Fiction",
  "Books > Literature & Fiction > History & Criticism",
  "Books > Literature & Fiction > Humor & Satire",
  "Books > Literature & Fiction > Literary",
  "Books > Literature & Fiction > Poetry",
  "Books > Literature & Fiction > Short Stories & Anthologies",
  "Books > Literature & Fiction > Women's Fiction",
  "Books > Literature & Fiction > World Literature",

  "Books > Romance",
  "Books > Romance > Action & Adventure",
  "Books > Romance > Contemporary",
  "Books > Romance > Erotica",
  "Books > Romance > Fantasy",
  "Books > Romance > Historical",
  "Books > Romance > Holidays",
  "Books > Romance > Paranormal",
  "Books > Romance > Romantic Comedy",
  "Books > Romance > Romantic Suspense",
  "Books > Romance > Romantasy",
  "Books > Romance > Sports",
  "Books > Romance > Western",

  "Books > Science Fiction & Fantasy",
  "Books > Science Fiction & Fantasy > Fantasy",
  "Books > Science Fiction & Fantasy > Fantasy > Arthurian",
  "Books > Science Fiction & Fantasy > Fantasy > Dragons & Mythical Creatures",
  "Books > Science Fiction & Fantasy > Fantasy > Epic",
  "Books > Science Fiction & Fantasy > Fantasy > Historical",
  "Books > Science Fiction & Fantasy > Fantasy > Paranormal & Urban",
  "Books > Science Fiction & Fantasy > Fantasy > Romantic",
  "Books > Science Fiction & Fantasy > Fantasy > Sword & Sorcery",
  "Books > Science Fiction & Fantasy > Gaming",
  "Books > Science Fiction & Fantasy > Science Fiction",
  "Books > Science Fiction & Fantasy > Science Fiction > Adventure",
  "Books > Science Fiction & Fantasy > Science Fiction > Alien Invasion",
  "Books > Science Fiction & Fantasy > Science Fiction > Cyberpunk",
  "Books > Science Fiction & Fantasy > Science Fiction > Dystopian",
  "Books > Science Fiction & Fantasy > Science Fiction > Military",
  "Books > Science Fiction & Fantasy > Science Fiction > Space Opera",
  "Books > Science Fiction & Fantasy > Science Fiction > Time Travel",

  "Books > Mystery, Thriller & Suspense",
  "Books > Mystery, Thriller & Suspense > Mystery",
  "Books > Mystery, Thriller & Suspense > Mystery > Cozy",
  "Books > Mystery, Thriller & Suspense > Mystery > Hard-Boiled",
  "Books > Mystery, Thriller & Suspense > Mystery > Police Procedurals",
  "Books > Mystery, Thriller & Suspense > Mystery > Private Investigators",
  "Books > Mystery, Thriller & Suspense > Thrillers",
  "Books > Mystery, Thriller & Suspense > Thrillers & Suspense",
  "Books > Mystery, Thriller & Suspense > True Crime",

  "Books > Teen & Young Adult > Literature & Fiction",
  "Books > Teen & Young Adult > Mysteries & Thrillers",
  "Books > Teen & Young Adult > Romance",
  "Books > Teen & Young Adult > Science Fiction & Fantasy",
  "Books > Teen & Young Adult > Social Issues",

  "Books > Children's Books > Literature & Fiction",
  "Books > Children's Books > Mysteries & Detectives",
  "Books > Children's Books > Science Fiction & Fantasy",
  "Books > Children's Books > Fairy Tales, Folk Tales & Myths",

  // Nonfiction
  "Books > Business & Money",
  "Books > Business & Money > Economics",
  "Books > Business & Money > Finance",
  "Books > Business & Money > Investing",
  "Books > Business & Money > Management & Leadership",
  "Books > Business & Money > Marketing & Sales",
  "Books > Business & Money > Personal Finance",
  "Books > Business & Money > Small Business & Entrepreneurship",
  "Books > Business & Money > Women & Business",

  "Books > Self-Help",
  "Books > Self-Help > Communication & Social Skills",
  "Books > Self-Help > Creativity",
  "Books > Self-Help > Death & Grief",
  "Books > Self-Help > Emotions",
  "Books > Self-Help > Happiness",
  "Books > Self-Help > Motivational",
  "Books > Self-Help > Personal Transformation",
  "Books > Self-Help > Relationships",
  "Books > Self-Help > Self-Esteem",
  "Books > Self-Help > Stress Management",
  "Books > Self-Help > Success",
  "Books > Self-Help > Time Management",

  "Books > Health, Fitness & Dieting",
  "Books > Health, Fitness & Dieting > Aging",
  "Books > Health, Fitness & Dieting > Alternative Medicine",
  "Books > Health, Fitness & Dieting > Diets & Weight Loss",
  "Books > Health, Fitness & Dieting > Exercise & Fitness",
  "Books > Health, Fitness & Dieting > Mental Health",
  "Books > Health, Fitness & Dieting > Nutrition",
  "Books > Health, Fitness & Dieting > Psychology & Counseling",
  "Books > Health, Fitness & Dieting > Women's Health",

  "Books > History",
  "Books > History > Africa",
  "Books > History > Americas",
  "Books > History > Ancient Civilizations",
  "Books > History > Asia",
  "Books > History > Europe",
  "Books > History > Middle East",
  "Books > History > Military",
  "Books > History > World",

  "Books > Biographies & Memoirs",
  "Books > Biographies & Memoirs > Arts & Literature",
  "Books > Biographies & Memoirs > Historical",
  "Books > Biographies & Memoirs > Leaders & Notable People",
  "Books > Biographies & Memoirs > Memoirs",
  "Books > Biographies & Memoirs > True Crime",

  "Books > Politics & Social Sciences",
  "Books > Politics & Social Sciences > Philosophy",
  "Books > Politics & Social Sciences > Politics & Government",
  "Books > Politics & Social Sciences > Social Sciences",
  "Books > Politics & Social Sciences > Sociology",
  "Books > Politics & Social Sciences > Women's Studies",

  "Books > Religion & Spirituality",
  "Books > Religion & Spirituality > Christian Living",
  "Books > Religion & Spirituality > New Age & Spirituality",
  "Books > Religion & Spirituality > Occult & Paranormal",
  "Books > Religion & Spirituality > Worship & Devotion",

  "Books > Science & Math",
  "Books > Science & Math > Astronomy & Space Science",
  "Books > Science & Math > Earth Sciences",
  "Books > Science & Math > Environment",
  "Books > Science & Math > Evolution",
  "Books > Science & Math > Mathematics",
  "Books > Science & Math > Nature & Ecology",
  "Books > Science & Math > Physics",

  "Books > Computers & Technology",
  "Books > Computers & Technology > Business Technology",
  "Books > Computers & Technology > Computer Science",
  "Books > Computers & Technology > Internet & Social Media",
  "Books > Computers & Technology > Programming",
  "Books > Computers & Technology > Security & Encryption",
  "Books > Computers & Technology > Web Development & Design",

  "Books > Crafts, Hobbies & Home",
  "Books > Crafts, Hobbies & Home > Crafts & Hobbies",
  "Books > Crafts, Hobbies & Home > Gardening & Horticulture",
  "Books > Crafts, Hobbies & Home > Home Improvement & Design",
  "Books > Crafts, Hobbies & Home > Pets & Animal Care",

  "Books > Cookbooks, Food & Wine",
  "Books > Cookbooks, Food & Wine > Baking",
  "Books > Cookbooks, Food & Wine > Quick & Easy",
  "Books > Cookbooks, Food & Wine > Special Diet",
  "Books > Cookbooks, Food & Wine > Vegetarian & Vegan",

  "Books > Travel",
  "Books > Travel > Europe",
  "Books > Travel > Specialty Travel",
  "Books > Travel > Travel Writing",
  "Books > Travel > United States",

  "Books > Education & Teaching",
  "Books > Education & Teaching > Schools & Teaching",
  "Books > Education & Teaching > Studying & Workbooks",

  "Books > Parenting & Relationships",
  "Books > Parenting & Relationships > Family Relationships",
  "Books > Parenting & Relationships > Marriage & Adult Relationships",
  "Books > Parenting & Relationships > Parenting",

  "Books > Humor & Entertainment",
  "Books > Humor & Entertainment > Humor",
  "Books > Humor & Entertainment > Performing Arts",
  "Books > Humor & Entertainment > Pop Culture",
  "Books > Humor & Entertainment > Puzzles & Games",

  "Books > Reference",
  "Books > Reference > Dictionaries & Thesauruses",
  "Books > Reference > Writing, Research & Publishing Guides",

  "Books > Sports & Outdoors",
  "Books > Sports & Outdoors > Coaching",
  "Books > Sports & Outdoors > Outdoor Recreation",
  "Books > Sports & Outdoors > Training",
];

const LOOKUP = new Map(CATEGORY_REFERENCE.map((path) => [path.toLowerCase(), path]));

const normalise = (line = "") =>
  String(line)
    .replace(/[›→]/g, ">")
    .replace(/\s*>\s*/g, " > ")
    .replace(/^["'`]|["'`]$/g, "")
    .trim();

// Returns the exact reference spelling, or null when the model invented a path.
export function canonicalCategory(line) {
  const key = normalise(line).toLowerCase();
  return LOOKUP.get(key) || null;
}

export function canonicalCategories(lines = []) {
  return lines.map(canonicalCategory).filter(Boolean);
}

// Deterministic nearest-shelf selection for when the model will not stay inside
// the reference. Scores by the words in the genre, premise, themes and reader.
export function fallbackCategories(book = {}, plan = {}, count = 3) {
  const source = [
    book.genre,
    plan.genre,
    plan.premise,
    (plan.themes || []).join(" "),
    book.topic,
    book.audience,
    plan.logline,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const tokens = new Set(source.match(/[a-z]{4,}/g) || []);
  const genre = String(book.genre || plan.genre || "").toLowerCase();

  const has = (...words) => words.some((word) => genre.includes(word));
  const familyBoost = (lower) => {
    let score = 0;
    if (has("romantasy")) {
      if (/romance > romantasy/.test(lower)) score += 30;
      if (/romance > fantasy/.test(lower)) score += 18;
      if (/fantasy > romantic/.test(lower)) score += 16;
    } else if (has("romance", "romantic")) {
      if (/books > romance/.test(lower)) score += 20;
    }
    if (has("fantasy")) {
      if (/science fiction & fantasy > fantasy/.test(lower)) score += 14;
    }
    if (has("science fiction", "sci-fi", "scifi", "space opera")) {
      if (/science fiction/.test(lower)) score += 14;
    }
    if (has("thriller", "suspense")) {
      if (/mystery, thriller & suspense > thriller/.test(lower)) score += 18;
    }
    if (has("mystery", "crime", "detective")) {
      if (/mystery/.test(lower)) score += 18;
    }
    if (has("historical")) {
      if (/historical fiction|books > history/.test(lower)) score += 12;
    }
    if (has("young adult", "teen", "ya ")) {
      if (/teen & young adult/.test(lower)) score += 20;
    }
    if (has("children", "picture book", "middle grade")) {
      if (/children's books/.test(lower)) score += 20;
    }
    if (has("business", "marketing", "entrepreneur", "leadership", "startup")) {
      if (/business & money/.test(lower)) score += 20;
    }
    if (has("self-help", "self help", "productivity", "habit", "mindset")) {
      if (/self-help/.test(lower)) score += 20;
    }
    if (has("health", "fitness", "diet", "nutrition", "workout")) {
      if (/health, fitness & dieting/.test(lower)) score += 18;
    }
    if (has("memoir", "biography", "autobiography")) {
      if (/biographies & memoirs/.test(lower)) score += 20;
    }
    if (has("cookbook", "recipe", "cooking")) {
      if (/cookbooks, food & wine/.test(lower)) score += 20;
    }
    if (has("travel", "guidebook")) {
      if (/books > travel/.test(lower)) score += 18;
    }
    if (has("programming", "software", "coding", "developer")) {
      if (/computers & technology/.test(lower)) score += 18;
    }
    return score;
  };

  const scored = CATEGORY_REFERENCE.map((path) => {
    const lower = path.toLowerCase();
    const words = new Set(lower.match(/[a-z]{4,}/g) || []);
    let score = familyBoost(lower);
    for (const token of tokens) if (words.has(token)) score += 1.5;
    if (genre && lower.includes(genre)) score += 8;
    return { path, score };
  }).sort(
    (a, b) =>
      b.score - a.score ||
      a.path.split(">").length - b.path.split(">").length ||
      a.path.localeCompare(b.path)
  );

  const picked = [];
  for (const { path } of scored) {
    const lower = path.toLowerCase();
    const related = picked.some((existing) => {
      const other = existing.toLowerCase();
      return other === lower || other.startsWith(`${lower} > `) || lower.startsWith(`${other} > `);
    });
    if (related) continue;
    picked.push(path);
    if (picked.length === count) break;
  }
  return picked;
}

// True when two selections are duplicates or a parent/child pair.
export function categoriesConflict(a, b) {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  return left === right || left.startsWith(`${right} > `) || right.startsWith(`${left} > `);
}
