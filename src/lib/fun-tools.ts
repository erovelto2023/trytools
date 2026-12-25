// Pure helpers for the random and quiz tools (71–77).
// Everything runs in the browser (or in Node during tests) with no server calls.

export type Rng = () => number;

function cleanText(value: unknown, max = 120): string {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** A random integer in [0, size), driven by the given random function. */
export function randomIntBelow(size: number, rng: Rng = Math.random): number {
  if (!Number.isFinite(size) || size <= 1) return 0;
  const roll = Number(rng());
  const safe = Number.isFinite(roll) ? Math.min(Math.max(roll, 0), 0.999999999) : 0;
  return Math.floor(safe * size);
}

function shuffleInPlace<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = randomIntBelow(i + 1, rng);
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

/** Draw up to `count` different integers from min..max (inclusive), sorted low to high. */
export function pickDistinct(
  count: number,
  min: number,
  max: number,
  rng: Rng = Math.random
): number[] {
  let low = clampInt(min, -1_000_000_000, 1_000_000_000, 1);
  let high = clampInt(max, -1_000_000_000, 1_000_000_000, 49);
  if (low > high) [low, high] = [high, low];
  const range = high - low + 1;
  const wanted = Math.min(clampInt(count, 0, 20, 0), range);
  if (wanted <= 0) return [];
  const seen = new Set<number>();
  const numbers: number[] = [];
  let guard = 0;
  const maxGuard = wanted * 200 + 20_000;
  while (numbers.length < wanted && guard < maxGuard) {
    guard += 1;
    const value = low + randomIntBelow(range, rng);
    if (!seen.has(value)) {
      seen.add(value);
      numbers.push(value);
    }
  }
  return numbers.sort((a, b) => a - b);
}

/* ------------------------------------------------------------------ */
/* 71. Random Number Generator                                         */
/* ------------------------------------------------------------------ */

export type NumberSort = "none" | "asc" | "desc";

export type RandomNumberOptions = {
  min: number;
  max: number;
  count: number;
  unique: boolean;
  sort: NumberSort;
};

export type RandomNumberResult = { numbers: number[]; error: string };

export function parseNumberSort(value: string): NumberSort {
  if (value === "asc" || value === "desc") return value;
  return "none";
}

export function generateRandomNumbers(
  options: Partial<RandomNumberOptions>,
  rng: Rng = Math.random
): RandomNumberResult {
  let low = clampInt(options.min, -1_000_000_000, 1_000_000_000, 1);
  let high = clampInt(options.max, -1_000_000_000, 1_000_000_000, 100);
  if (low > high) [low, high] = [high, low];
  const count = clampInt(options.count, 1, 1000, 5);
  const range = high - low + 1;
  const unique = options.unique !== false;

  if (unique && range < count) {
    return {
      numbers: [],
      error: `The range has only ${range} ${range === 1 ? "number" : "numbers"}. Turn off Unique numbers or make the range wider.`,
    };
  }

  let numbers: number[] = [];
  if (!unique) {
    for (let i = 0; i < count; i += 1) numbers.push(low + randomIntBelow(range, rng));
  } else if (range === count) {
    numbers = [];
    for (let i = 0; i < count; i += 1) numbers.push(low + i);
    shuffleInPlace(numbers, rng);
  } else {
    const seen = new Set<number>();
    let guard = 0;
    const maxGuard = count * 200 + 20_000;
    while (numbers.length < count && guard < maxGuard) {
      guard += 1;
      const value = low + randomIntBelow(range, rng);
      if (!seen.has(value)) {
        seen.add(value);
        numbers.push(value);
      }
    }
    if (numbers.length < count) {
      return {
        numbers: [],
        error: "Could not make enough unique numbers. Try a wider range or fewer numbers.",
      };
    }
  }

  if (options.sort === "asc") numbers.sort((a, b) => a - b);
  else if (options.sort === "desc") numbers.sort((a, b) => b - a);
  return { numbers, error: "" };
}

export function numbersToText(numbers: readonly number[]): string {
  return numbers.join(", ");
}

/* ------------------------------------------------------------------ */
/* 72. Random Name Picker                                              */
/* ------------------------------------------------------------------ */

export function parseNames(text: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const name = cleanText(raw, 60);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
    if (names.length >= 300) break;
  }
  return names;
}

export function pickName(names: readonly string[], rng: Rng = Math.random): string | null {
  if (names.length === 0) return null;
  const choice = names[randomIntBelow(names.length, rng)];
  return choice ?? null;
}

export function removeName(names: readonly string[], value: string): string[] {
  const index = names.indexOf(value);
  if (index === -1) return [...names];
  return [...names.slice(0, index), ...names.slice(index + 1)];
}

/* ------------------------------------------------------------------ */
/* 73. Trivia Quiz Generator                                           */
/* ------------------------------------------------------------------ */

export const TRIVIA_OPTION_COUNT = 4;

export type TriviaQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
};

export type PlayableQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
};

export type QuizResultRow = {
  question: string;
  chosen: number;
  chosenText: string;
  correctText: string;
  isCorrect: boolean;
};

export type QuizScore = {
  score: number;
  total: number;
  percent: number;
  results: QuizResultRow[];
};

/** Make a blank question with four empty answer choices. */
export function createTriviaQuestion(id: string): TriviaQuestion {
  return { id, prompt: "", options: ["", "", "", ""], correctIndex: 0 };
}

/**
 * Questions that are ready to play: a prompt, at least two filled choices and a
 * marked correct choice that is not empty. Empty choices are removed and the
 * correct answer index is moved to match.
 */
export function playableQuestions(questions: readonly TriviaQuestion[]): PlayableQuestion[] {
  const playable: PlayableQuestion[] = [];
  for (const raw of questions) {
    const prompt = cleanText(raw.prompt, 200);
    if (!prompt) continue;
    const filled: { text: string; index: number }[] = [];
    raw.options.forEach((option, index) => {
      const text = cleanText(option, 120);
      if (text) filled.push({ text, index });
    });
    if (filled.length < 2) continue;
    const correct = filled.findIndex((option) => option.index === raw.correctIndex);
    if (correct === -1) continue;
    playable.push({
      id: raw.id,
      prompt,
      options: filled.map((option) => option.text),
      correctIndex: correct,
    });
  }
  return playable;
}

export function scoreQuiz(
  questions: readonly PlayableQuestion[],
  answers: readonly (number | null | undefined)[]
): QuizScore {
  const results: QuizResultRow[] = questions.map((question, index) => {
    const picked = answers[index];
    const chosen =
      typeof picked === "number" && Number.isInteger(picked) && picked >= 0 && picked < question.options.length
        ? picked
        : -1;
    return {
      question: question.prompt,
      chosen,
      chosenText: chosen >= 0 ? (question.options[chosen] ?? "") : "No answer",
      correctText: question.options[question.correctIndex] ?? "",
      isCorrect: chosen === question.correctIndex,
    };
  });
  const total = results.length;
  const score = results.filter((row) => row.isCorrect).length;
  return { score, total, percent: total ? Math.round((score / total) * 100) : 0, results };
}

export function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export function triviaQuizToText(title: string, questions: readonly TriviaQuestion[]): string {
  const playable = playableQuestions(questions);
  const heading = cleanText(title, 140) || "Trivia quiz";
  if (playable.length === 0) return heading;
  const lines: string[] = [heading, ""];
  playable.forEach((question, index) => {
    lines.push(`${index + 1}. ${question.prompt}`);
    question.options.forEach((option, optionIndex) => {
      lines.push(`   ${optionLetter(optionIndex)}. ${option}`);
    });
    lines.push("");
  });
  lines.push("Answer key");
  playable.forEach((question, index) => {
    lines.push(`${index + 1}. ${optionLetter(question.correctIndex)}`);
  });
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* 74. Personality Quiz Creator                                        */
/* ------------------------------------------------------------------ */

export type PersonalityQuestion = { id: string; prompt: string; left: string; right: string };

export type PersonalityQuiz = {
  title: string;
  left: { name: string; description: string };
  right: { name: string; description: string };
  questions: PersonalityQuestion[];
};

export type PersonalitySide = "left" | "right";

export type PlayablePersonality = {
  title: string;
  leftName: string;
  leftDescription: string;
  rightName: string;
  rightDescription: string;
  questions: { id: string; prompt: string; left: string; right: string }[];
};

export type PersonalityResult = {
  leftCount: number;
  rightCount: number;
  total: number;
  winner: PersonalitySide;
  percent: number;
  resultName: string;
  resultDescription: string;
};

export function createPersonalityQuestion(id: string): PersonalityQuestion {
  return { id, prompt: "", left: "", right: "" };
}

/** Trim the quiz, fill in fallback outcome names and drop questions that are not complete. */
export function playablePersonalityQuiz(quiz: PersonalityQuiz): PlayablePersonality {
  const questions: PlayablePersonality["questions"] = [];
  for (const raw of quiz.questions) {
    const prompt = cleanText(raw.prompt, 160);
    const left = cleanText(raw.left, 120);
    const right = cleanText(raw.right, 120);
    if (!prompt || !left || !right) continue;
    questions.push({ id: raw.id, prompt, left, right });
  }
  return {
    title: cleanText(quiz.title, 140) || "Personality quiz",
    leftName: cleanText(quiz.left?.name, 60) || "Result A",
    leftDescription: cleanText(quiz.left?.description, 300),
    rightName: cleanText(quiz.right?.name, 60) || "Result B",
    rightDescription: cleanText(quiz.right?.description, 300),
    questions,
  };
}

/** Tally the answers. A tie goes to the first result (the left side). */
export function scorePersonality(
  quiz: PlayablePersonality,
  answers: readonly (PersonalitySide | null | undefined)[]
): PersonalityResult {
  let leftCount = 0;
  let rightCount = 0;
  const total = quiz.questions.length;
  for (let i = 0; i < total; i += 1) {
    if (answers[i] === "right") rightCount += 1;
    else leftCount += 1;
  }
  const winner: PersonalitySide = rightCount > leftCount ? "right" : "left";
  const winnerCount = winner === "right" ? rightCount : leftCount;
  return {
    leftCount,
    rightCount,
    total,
    winner,
    percent: total > 0 ? Math.round((winnerCount / total) * 100) : 0,
    resultName: winner === "right" ? quiz.rightName : quiz.leftName,
    resultDescription: winner === "right" ? quiz.rightDescription : quiz.leftDescription,
  };
}

export function personalityQuizToText(quiz: PersonalityQuiz): string {
  const playable = playablePersonalityQuiz(quiz);
  const lines: string[] = [playable.title, "", `Results: ${playable.leftName} or ${playable.rightName}`];
  if (playable.questions.length === 0) return lines.join("\n");
  lines.push("");
  playable.questions.forEach((question, index) => {
    lines.push(`${index + 1}. ${question.prompt}`);
    lines.push(`   A. ${question.left}`);
    lines.push(`   B. ${question.right}`);
  });
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* 75. Would You Rather Generator                                      */
/* ------------------------------------------------------------------ */

export type Dilemma = { a: string; b: string };

export const WOULD_YOU_RATHER_QUESTIONS: Dilemma[] = [
  { a: "always be 10 minutes early", b: "always be 30 minutes late" },
  { a: "be able to talk to animals", b: "speak every human language" },
  { a: "always have to sing instead of speak", b: "always have to dance everywhere you go" },
  { a: "never use a phone again", b: "never watch a film or show again" },
  { a: "have free food for life", b: "have free travel for life" },
  { a: "live by the sea", b: "live in the mountains" },
  { a: "have a personal chef", b: "have a personal trainer" },
  { a: "always be too hot", b: "always be too cold" },
  { a: "be famous for something silly", b: "be unknown but very rich" },
  { a: "read minds for one day", b: "be invisible for one day" },
  { a: "only eat sweet food", b: "only eat spicy food" },
  { a: "have a rewind button for your day", b: "have a pause button for your day" },
  { a: "start every morning with a cold shower", b: "start every morning with a 5 km run" },
  { a: "have unlimited coffee", b: "have unlimited tea" },
  { a: "work four long days a week", b: "work five short days a week" },
  { a: "always win board games", b: "always win card games" },
  { a: "live without music", b: "live without films" },
  { a: "have a robot that cleans your home", b: "have a robot that does your homework" },
  { a: "be the funniest person in the room", b: "be the smartest person in the room" },
  { a: "travel back to the past", b: "travel forward to the future" },
  { a: "have a pet dragon", b: "have a pet dinosaur" },
  { a: "only be able to whisper", b: "only be able to shout" },
  { a: "eat pizza for a month", b: "eat tacos for a month" },
  { a: "have no homework ever again", b: "have no chores ever again" },
  { a: "always find money on the street", b: "always find lost items for people" },
  { a: "be great at drawing", b: "be great at singing" },
  { a: "live in a treehouse", b: "live in a houseboat" },
  { a: "never wait in a queue again", b: "never get stuck in traffic again" },
  { a: "have a photographic memory", b: "be able to fly" },
  { a: "give up chocolate for a year", b: "give up social media for a year" },
  { a: "play in a band", b: "star in a film" },
  { a: "have a snow day every week", b: "have a sunny beach day every week" },
  { a: "only use a bike to get around", b: "only use trains to get around" },
  { a: "find a treasure map", b: "find a secret passage in your home" },
  { a: "have every meal cooked for you", b: "have every room cleaned for you" },
  { a: "be able to pause time for 10 seconds", b: "be able to fly for 10 seconds" },
  { a: "always have a full fridge", b: "always have a full fuel tank" },
  { a: "be in a band with your best friends", b: "be in a sports team with your best friends" },
  { a: "have a garden that grows pizza", b: "have a tree that grows money" },
  { a: "speak to aliens", b: "meet a friendly ghost" },
];

/** Pick `count` different questions in random order. */
export function pickDilemmas(
  count: number,
  rng: Rng = Math.random,
  bank: readonly Dilemma[] = WOULD_YOU_RATHER_QUESTIONS
): Dilemma[] {
  const wanted = clampInt(count, 1, Math.max(1, bank.length), 1);
  const indices = bank.map((_, index) => index);
  shuffleInPlace(indices, rng);
  return indices.slice(0, Math.min(wanted, bank.length)).map((index) => bank[index]!);
}

export function wouldYouRatherText(dilemmas: readonly Dilemma[]): string {
  if (dilemmas.length === 0) return "";
  const lines = ["Would you rather…", ""];
  dilemmas.forEach((item, index) => {
    lines.push(`${index + 1}. Would you rather ${item.a} or ${item.b}?`);
  });
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* 76. Lottery Number Generator                                        */
/* ------------------------------------------------------------------ */

export type LotteryGame = {
  id: string;
  name: string;
  mainCount: number;
  mainMin: number;
  mainMax: number;
  bonusCount: number;
  bonusMin: number;
  bonusMax: number;
};

export const LOTTERY_GAMES: LotteryGame[] = [
  { id: "lotto649", name: "Lotto 6/49", mainCount: 6, mainMin: 1, mainMax: 49, bonusCount: 1, bonusMin: 1, bonusMax: 49 },
  {
    id: "five-plus-one",
    name: "5 numbers (1–69) + 1 bonus (1–26)",
    mainCount: 5,
    mainMin: 1,
    mainMax: 69,
    bonusCount: 1,
    bonusMin: 1,
    bonusMax: 26,
  },
  {
    id: "five-plus-two",
    name: "5 numbers (1–50) + 2 bonus (1–12)",
    mainCount: 5,
    mainMin: 1,
    mainMax: 50,
    bonusCount: 2,
    bonusMin: 1,
    bonusMax: 12,
  },
  { id: "custom", name: "Custom", mainCount: 6, mainMin: 1, mainMax: 45, bonusCount: 0, bonusMin: 1, bonusMax: 10 },
];

export type LotteryPick = { main: number[]; bonus: number[] };
export type LotteryDraws = { draws: LotteryPick[]; error: string };

export function lotteryGameById(id: string): LotteryGame {
  return LOTTERY_GAMES.find((game) => game.id === id) ?? LOTTERY_GAMES[0]!;
}

function sortedRange(low: number, high: number, exclude: ReadonlySet<number>): number[] {
  const values: number[] = [];
  for (let value = low; value <= high; value += 1) {
    if (!exclude.has(value)) values.push(value);
  }
  return values;
}

export function generateLotteryDraws(
  game: Partial<LotteryGame>,
  lines: number,
  rng: Rng = Math.random
): LotteryDraws {
  const mainCount = clampInt(game.mainCount, 0, 20, 6);
  let mainMin = clampInt(game.mainMin, 0, 999, 1);
  let mainMax = clampInt(game.mainMax, 0, 999, 49);
  if (mainMin > mainMax) [mainMin, mainMax] = [mainMax, mainMin];
  const mainRange = mainMax - mainMin + 1;

  const bonusCount = clampInt(game.bonusCount, 0, 10, 0);
  let bonusMin = clampInt(game.bonusMin, 0, 999, 1);
  let bonusMax = clampInt(game.bonusMax, 0, 999, 10);
  if (bonusMin > bonusMax) [bonusMin, bonusMax] = [bonusMax, bonusMin];
  const bonusRange = bonusMax - bonusMin + 1;

  if (mainCount < 1) return { draws: [], error: "Add at least one main number." };
  if (mainRange < mainCount) {
    return {
      draws: [],
      error: `The main range holds only ${mainRange} ${mainRange === 1 ? "number" : "numbers"}, but ${mainCount} are needed.`,
    };
  }
  if (bonusCount > 0 && bonusRange < bonusCount) {
    return {
      draws: [],
      error: `The bonus range holds only ${bonusRange} ${bonusRange === 1 ? "number" : "numbers"}, but ${bonusCount} are needed.`,
    };
  }
  const samePool = bonusCount > 0 && bonusMin === mainMin && bonusMax === mainMax;
  if (samePool && mainRange < mainCount + bonusCount) {
    return {
      draws: [],
      error: "The range is too small for the main numbers and the bonus numbers together.",
    };
  }

  const lineCount = clampInt(lines, 1, 10, 1);
  const draws: LotteryPick[] = [];
  for (let line = 0; line < lineCount; line += 1) {
    const main = pickDistinct(mainCount, mainMin, mainMax, rng);
    let bonus: number[] = [];
    if (bonusCount > 0) {
      if (samePool) {
        const pool = sortedRange(bonusMin, bonusMax, new Set(main));
        shuffleInPlace(pool, rng);
        bonus = pool.slice(0, bonusCount).sort((a, b) => a - b);
      } else {
        bonus = pickDistinct(bonusCount, bonusMin, bonusMax, rng);
      }
    }
    draws.push({ main, bonus });
  }
  return { draws, error: "" };
}

export function lotteryToText(draws: readonly LotteryPick[]): string {
  return draws
    .map(
      (draw, index) =>
        `${index + 1}) ${draw.main.join(" ")}${draw.bonus.length ? ` | Bonus: ${draw.bonus.join(" ")}` : ""}`
    )
    .join("\n");
}

/* ------------------------------------------------------------------ */
/* 77. Dice Roller                                                     */
/* ------------------------------------------------------------------ */

export const DICE_TYPES = [4, 6, 8, 10, 12, 20, 100] as const;

export type RollResult = {
  sides: number;
  count: number;
  modifier: number;
  rolls: number[];
  total: number;
};

export function rollDie(sides: number, rng: Rng = Math.random): number {
  const safeSides = clampInt(sides, 2, 1000, 6);
  return 1 + randomIntBelow(safeSides, rng);
}

export function rollDice(
  sides: number,
  count: number,
  modifier: number,
  rng: Rng = Math.random
): RollResult {
  const safeSides = clampInt(sides, 2, 1000, 6);
  const safeCount = clampInt(count, 1, 50, 1);
  const safeModifier = clampInt(modifier, -1000, 1000, 0);
  const rolls: number[] = [];
  for (let i = 0; i < safeCount; i += 1) rolls.push(rollDie(safeSides, rng));
  const total = rolls.reduce((sum, value) => sum + value, 0) + safeModifier;
  return { sides: safeSides, count: safeCount, modifier: safeModifier, rolls, total };
}

export function rollText(result: RollResult): string {
  const sign =
    result.modifier > 0 ? ` + ${result.modifier}` : result.modifier < 0 ? ` - ${Math.abs(result.modifier)}` : "";
  return `${result.count}d${result.sides}${sign}: ${result.rolls.join(", ")} = ${result.total}`;
}
