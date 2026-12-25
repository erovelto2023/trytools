import test from "node:test";
import assert from "node:assert/strict";
import {
  DICE_TYPES,
  LOTTERY_GAMES,
  WOULD_YOU_RATHER_QUESTIONS,
  createPersonalityQuestion,
  createTriviaQuestion,
  generateLotteryDraws,
  generateRandomNumbers,
  lotteryGameById,
  lotteryToText,
  numbersToText,
  optionLetter,
  parseNames,
  parseNumberSort,
  personalityQuizToText,
  pickDilemmas,
  pickDistinct,
  pickName,
  playablePersonalityQuiz,
  playableQuestions,
  randomIntBelow,
  removeName,
  rollDice,
  rollDie,
  rollText,
  scorePersonality,
  scoreQuiz,
  triviaQuizToText,
  wouldYouRatherText,
} from "../src/lib/fun-tools.ts";

/** Small seeded random generator for repeatable tests. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sequence(values) {
  let index = 0;
  return () => values[index++ % values.length];
}

/* ------------------------- Random numbers --------------------------- */

test("randomIntBelow respects the random roll and ignores bad values", () => {
  assert.equal(randomIntBelow(0), 0);
  assert.equal(randomIntBelow(10, () => 0), 0);
  assert.equal(randomIntBelow(10, () => 0.99), 9);
  assert.equal(randomIntBelow(10, () => 1), 9);
  assert.equal(randomIntBelow(10, () => Number.NaN), 0);
});

test("random numbers stay in range and repeat only when unique is off", () => {
  const rng = seeded(1234);
  const repeated = generateRandomNumbers({ min: 1, max: 6, count: 30, unique: false }, rng);
  assert.equal(repeated.error, "");
  assert.equal(repeated.numbers.length, 30);
  assert.ok(repeated.numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= 6));

  const unique = generateRandomNumbers({ min: 1, max: 49, count: 6, unique: true }, rng);
  assert.equal(unique.numbers.length, 6);
  assert.equal(new Set(unique.numbers).size, 6);
  assert.ok(unique.numbers.every((n) => n >= 1 && n <= 49));
});

test("random numbers sort, swap a reversed range and fill a full range", () => {
  const asc = generateRandomNumbers({ min: 10, max: 1, count: 10, unique: true, sort: "asc" }, seeded(7));
  assert.deepEqual(
    asc.numbers,
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  );
  const desc = generateRandomNumbers({ min: 1, max: 5, count: 5, unique: false, sort: "desc" }, seeded(3));
  assert.equal(desc.numbers.length, 5);
  for (let i = 1; i < desc.numbers.length; i += 1) assert.ok(desc.numbers[i - 1] >= desc.numbers[i]);
  assert.equal(parseNumberSort("asc"), "asc");
  assert.equal(parseNumberSort("random"), "none");
  assert.equal(numbersToText([3, 14, 15]), "3, 14, 15");
});

test("random numbers report an impossible unique request and clamp counts", () => {
  const bad = generateRandomNumbers({ min: 1, max: 5, count: 10, unique: true });
  assert.deepEqual(bad.numbers, []);
  assert.match(bad.error, /only 5 numbers/);
  const one = generateRandomNumbers({ min: 7, max: 7, count: 0, unique: true }, seeded(1));
  assert.deepEqual(one.numbers, [7]);
  const many = generateRandomNumbers({ min: 1, max: 2000, count: 5000, unique: true }, seeded(9));
  assert.equal(many.numbers.length, 1000);
});

/* -------------------------- Name picker ----------------------------- */

test("names are parsed from lines, cleaned and deduplicated", () => {
  assert.deepEqual(parseNames(" Ana \n\nBen\nana\n  Chloë  \n"), ["Ana", "Ben", "Chloë"]);
  assert.deepEqual(parseNames(""), []);
  const many = parseNames(Array.from({ length: 320 }, (_, i) => `Name ${i}`).join("\n"));
  assert.equal(many.length, 300);
});

test("pickName and removeName work on the list", () => {
  const names = ["Ana", "Ben", "Chloë"];
  assert.equal(pickName([], () => 0), null);
  assert.equal(pickName(names, () => 0), "Ana");
  assert.equal(pickName(names, () => 0.99), "Chloë");
  assert.deepEqual(removeName(names, "Ben"), ["Ana", "Chloë"]);
  assert.deepEqual(removeName(names, "Zoe"), names);
});

/* --------------------------- Trivia quiz ---------------------------- */

test("new trivia questions start blank with four choices", () => {
  const question = createTriviaQuestion("q1");
  assert.deepEqual(question, { id: "q1", prompt: "", options: ["", "", "", ""], correctIndex: 0 });
});

test("playableQuestions keeps complete questions and remaps the correct answer", () => {
  const questions = [
    { id: "a", prompt: "  ", options: ["One", "Two", "", ""], correctIndex: 0 },
    { id: "b", prompt: "Pick a letter", options: ["", "Yes", "No", "Maybe"], correctIndex: 2 },
    { id: "c", prompt: "One choice only", options: ["Solo", "", "", ""], correctIndex: 0 },
    { id: "d", prompt: "Blank correct answer", options: ["Yes", "No", "", ""], correctIndex: 2 },
    { id: "e", prompt: "What is 2 + 2?", options: ["3", "4", "5", ""], correctIndex: 1 },
  ];
  const playable = playableQuestions(questions);
  assert.deepEqual(
    playable.map((q) => q.id),
    ["b", "e"]
  );
  assert.deepEqual(playable[0], {
    id: "b",
    prompt: "Pick a letter",
    options: ["Yes", "No", "Maybe"],
    correctIndex: 1,
  });
  assert.equal(playable[1].correctIndex, 1);
});

test("scoreQuiz counts correct answers and reviews each question", () => {
  const playable = playableQuestions([
    { id: "1", prompt: "Q1", options: ["A", "B", "", ""], correctIndex: 0 },
    { id: "2", prompt: "Q2", options: ["A", "B", "C", ""], correctIndex: 2 },
    { id: "3", prompt: "Q3", options: ["A", "B", "", ""], correctIndex: 1 },
  ]);
  const scored = scoreQuiz(playable, [0, 1, null, 9]);
  assert.equal(scored.total, 3);
  assert.equal(scored.score, 1);
  assert.equal(scored.percent, 33);
  assert.deepEqual(scored.results[0], {
    question: "Q1",
    chosen: 0,
    chosenText: "A",
    correctText: "A",
    isCorrect: true,
  });
  assert.equal(scored.results[1].isCorrect, false);
  assert.equal(scored.results[1].chosenText, "B");
  assert.equal(scored.results[1].correctText, "C");
  assert.equal(scored.results[2].chosen, -1);
  assert.equal(scored.results[2].chosenText, "No answer");
  assert.equal(scoreQuiz([], []).percent, 0);
});

test("quiz text and option letters are formatted for sharing", () => {
  assert.equal(optionLetter(0), "A");
  assert.equal(optionLetter(3), "D");
  const text = triviaQuizToText("Space quiz", [
    { id: "1", prompt: "Red planet?", options: ["Mars", "Venus", "", ""], correctIndex: 0 },
    { id: "2", prompt: "Blue planet?", options: ["Mars", "Venus", "Earth", ""], correctIndex: 2 },
  ]);
  assert.match(text, /^Space quiz\n\n1\. Red planet\?\n {3}A\. Mars\n {3}B\. Venus/);
  assert.match(text, /Answer key\n1\. A\n2\. C/);
  assert.equal(triviaQuizToText("Empty", []), "Empty");
});

/* ------------------------ Personality quiz -------------------------- */

test("personality quiz trims input, adds fallback names and drops half-filled questions", () => {
  const quiz = {
    title: "  ",
    left: { name: "", description: "  " },
    right: { name: "Explorer", description: "Loves the outdoors" },
    questions: [
      { id: "1", prompt: "Morning", left: "Sleep in", right: "Hike" },
      { id: "2", prompt: "Evening", left: "Film", right: "" },
      { id: "3", prompt: "  ", left: "A", right: "B" },
    ],
  };
  const playable = playablePersonalityQuiz(quiz);
  assert.equal(playable.title, "Personality quiz");
  assert.equal(playable.leftName, "Result A");
  assert.equal(playable.rightName, "Explorer");
  assert.equal(playable.questions.length, 1);
  assert.deepEqual(createPersonalityQuestion("p1"), { id: "p1", prompt: "", left: "", right: "" });
});

test("scorePersonality picks the side with more answers and sends ties left", () => {
  const playable = playablePersonalityQuiz({
    title: "Weekend type",
    left: { name: "Homebody", description: "Slow mornings." },
    right: { name: "Explorer", description: "Fresh air." },
    questions: [
      { id: "1", prompt: "Morning", left: "Sleep in", right: "Hike" },
      { id: "2", prompt: "Afternoon", left: "Book", right: "Trail" },
      { id: "3", prompt: "Evening", left: "Film", right: "Sunset" },
    ],
  });
  const leftWins = scorePersonality(playable, ["left", "left", "right"]);
  assert.equal(leftWins.leftCount, 2);
  assert.equal(leftWins.rightCount, 1);
  assert.equal(leftWins.winner, "left");
  assert.equal(leftWins.percent, 67);
  assert.equal(leftWins.resultName, "Homebody");

  const rightWins = scorePersonality(playable, ["right", "right", null]);
  assert.equal(rightWins.winner, "right");
  assert.equal(rightWins.resultName, "Explorer");
  assert.equal(rightWins.percent, 67);

  const twoQuestions = playablePersonalityQuiz({
    title: "Tie",
    left: { name: "Homebody", description: "" },
    right: { name: "Explorer", description: "" },
    questions: [
      { id: "1", prompt: "Morning", left: "Sleep in", right: "Hike" },
      { id: "2", prompt: "Evening", left: "Film", right: "Sunset" },
    ],
  });
  const tie = scorePersonality(twoQuestions, ["left", "right"]);
  assert.equal(tie.winner, "left");
  assert.equal(tie.percent, 50);
  const emptyQuiz = playablePersonalityQuiz({
    title: "",
    left: { name: "", description: "" },
    right: { name: "", description: "" },
    questions: [],
  });
  assert.equal(scorePersonality(emptyQuiz, []).percent, 0);
});

test("personality quiz text lists both results and each question", () => {
  const text = personalityQuizToText({
    title: "Weekend type",
    left: { name: "Homebody", description: "" },
    right: { name: "Explorer", description: "" },
    questions: [{ id: "1", prompt: "Morning", left: "Sleep in", right: "Hike" }],
  });
  assert.match(text, /^Weekend type\n\nResults: Homebody or Explorer/);
  assert.match(text, /1\. Morning\n {3}A\. Sleep in\n {3}B\. Hike/);
});

/* ------------------------ Would you rather -------------------------- */

test("would you rather bank is clean and has enough questions", () => {
  assert.ok(WOULD_YOU_RATHER_QUESTIONS.length >= 30);
  const seen = new Set();
  for (const item of WOULD_YOU_RATHER_QUESTIONS) {
    assert.ok(item.a.length > 2 && item.b.length > 2);
    assert.notEqual(item.a.toLowerCase(), item.b.toLowerCase());
    const key = [item.a.toLowerCase(), item.b.toLowerCase()].sort().join(" | ");
    assert.equal(seen.has(key), false);
    seen.add(key);
  }
});

test("pickDilemmas returns different questions and clamps the count", () => {
  const rng = seeded(42);
  const three = pickDilemmas(3, rng);
  assert.equal(three.length, 3);
  assert.equal(new Set(three.map((d) => d.a)).size, 3);
  assert.ok(three.every((d) => WOULD_YOU_RATHER_QUESTIONS.includes(d) || WOULD_YOU_RATHER_QUESTIONS.some((q) => q.a === d.a)));
  assert.equal(pickDilemmas(0, rng).length, 1);
  assert.equal(pickDilemmas(999, rng).length, WOULD_YOU_RATHER_QUESTIONS.length);

  const text = wouldYouRatherText([
    { a: "always be early", b: "always be late" },
    { a: "fly", b: "be invisible" },
  ]);
  assert.equal(text, "Would you rather…\n\n1. Would you rather always be early or always be late?\n2. Would you rather fly or be invisible?");
  assert.equal(wouldYouRatherText([]), "");
});

/* ---------------------- Lottery number generator -------------------- */

test("pickDistinct draws sorted, different numbers and clamps the count", () => {
  const numbers = pickDistinct(4, 10, 1, seeded(5));
  assert.equal(numbers.length, 4);
  assert.equal(new Set(numbers).size, 4);
  assert.ok(numbers.every((n) => n >= 1 && n <= 10));
  for (let i = 1; i < numbers.length; i += 1) assert.ok(numbers[i - 1] < numbers[i]);
  assert.deepEqual(pickDistinct(20, 1, 3, seeded(5)), [1, 2, 3]);
  assert.deepEqual(pickDistinct(0, 1, 10), []);
});

test("lottery draws follow each game range and keep bonus apart", () => {
  const rng = seeded(77);
  const lotto = generateLotteryDraws(lotteryGameById("lotto649"), 3, rng);
  assert.equal(lotto.error, "");
  assert.equal(lotto.draws.length, 3);
  for (const draw of lotto.draws) {
    assert.equal(draw.main.length, 6);
    assert.equal(new Set(draw.main).size, 6);
    assert.ok(draw.main.every((n) => n >= 1 && n <= 49));
    assert.equal(draw.bonus.length, 1);
    assert.ok(draw.bonus[0] >= 1 && draw.bonus[0] <= 49);
    assert.equal(draw.main.includes(draw.bonus[0]), false);
  }

  const fiveOne = generateLotteryDraws(lotteryGameById("five-plus-one"), 1, rng);
  assert.equal(fiveOne.draws[0].main.length, 5);
  assert.ok(fiveOne.draws[0].main.every((n) => n <= 69));
  assert.ok(fiveOne.draws[0].bonus[0] >= 1 && fiveOne.draws[0].bonus[0] <= 26);

  const fiveTwo = generateLotteryDraws(lotteryGameById("five-plus-two"), 1, rng);
  assert.equal(fiveTwo.draws[0].bonus.length, 2);
  assert.equal(new Set(fiveTwo.draws[0].bonus).size, 2);
  assert.ok(fiveTwo.draws[0].bonus.every((n) => n >= 1 && n <= 12));

  assert.ok(LOTTERY_GAMES.length >= 4);
});

test("lottery reports impossible custom ranges and clamps the line count", () => {
  const badMain = generateLotteryDraws({ mainCount: 6, mainMin: 1, mainMax: 5, bonusCount: 0 }, 1);
  assert.match(badMain.error, /only 5 numbers/);
  const badBonus = generateLotteryDraws(
    { mainCount: 2, mainMin: 1, mainMax: 10, bonusCount: 3, bonusMin: 1, bonusMax: 2 },
    1
  );
  assert.match(badBonus.error, /bonus range holds only 2/);
  const badPool = generateLotteryDraws(
    { mainCount: 4, mainMin: 1, mainMax: 5, bonusCount: 2, bonusMin: 1, bonusMax: 5 },
    1
  );
  assert.match(badPool.error, /too small/);
  const noMain = generateLotteryDraws({ mainCount: 0, mainMin: 1, mainMax: 10 }, 1);
  assert.match(noMain.error, /at least one main number/);

  const custom = generateLotteryDraws(
    { mainCount: 3, mainMin: 1, mainMax: 9, bonusCount: 0, bonusMin: 1, bonusMax: 5 },
    99,
    seeded(3)
  );
  assert.equal(custom.error, "");
  assert.equal(custom.draws.length, 10);
  assert.deepEqual(custom.draws[0].bonus, []);
  assert.equal(
    lotteryToText([
      { main: [3, 14, 22, 31, 40, 47], bonus: [9] },
      { main: [1, 2, 3, 4, 5], bonus: [] },
    ]),
    "1) 3 14 22 31 40 47 | Bonus: 9\n2) 1 2 3 4 5"
  );
});

/* ----------------------------- Dice roller -------------------------- */

test("rollDie covers the full range and rollDice adds the modifier", () => {
  assert.deepEqual([...DICE_TYPES], [4, 6, 8, 10, 12, 20, 100]);
  assert.equal(rollDie(6, () => 0), 1);
  assert.equal(rollDie(6, () => 0.999999), 6);
  assert.equal(rollDie(6, () => 1), 6);
  assert.equal(rollDie(1, () => 0.5), 2);

  const result = rollDice(6, 3, 2, sequence([0.5, 0.2, 0.99]));
  assert.deepEqual(result.rolls, [4, 2, 6]);
  assert.equal(result.total, 14);
  assert.equal(result.modifier, 2);
  assert.equal(rollText(result), "3d6 + 2: 4, 2, 6 = 14");
});

test("rollDice clamps odd input and formats modifiers", () => {
  const clamped = rollDice(6, 0, "abc", () => 0);
  assert.equal(clamped.count, 1);
  assert.equal(clamped.modifier, 0);
  assert.equal(rollText(clamped), "1d6: 1 = 1");

  const negative = rollDice(20, 1, -1, () => 0.7);
  assert.equal(negative.total, 14);
  assert.equal(rollText(negative), "1d20 - 1: 15 = 14");

  const big = rollDice(6, 500, 0, () => 0.5);
  assert.equal(big.count, 50);
  assert.equal(big.rolls.length, 50);
  assert.equal(big.total, 200);
});
