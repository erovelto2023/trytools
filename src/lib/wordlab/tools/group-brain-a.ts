import type { LabSpec, LabToolConfig } from "../types";
import { makeRandom, sheet, shuffle, table, text } from "../sheet";
import { matchstickPool } from "./group-logic-b";

type BankItem = { prompt: string; answer: string; note: string };

type BankOptions = {
  slug: string;
  tagline: string;
  instructions: string;
  fieldLabel?: string;
  items: BankItem[];
  min: number;
  max: number;
  defaultNumber: number;
  examples: { label: string; spec: Partial<LabSpec> }[];
  answerNote: string;
};

function bankTool(options: BankOptions): LabToolConfig {
  return {
    slug: options.slug,
    tagline: options.tagline,
    instructions: options.instructions,
    fields: [
      {
        key: "number",
        label: options.fieldLabel ?? "Challenges",
        min: options.min,
        max: options.max,
      },
    ],
    defaults: { number: options.defaultNumber },
    examples: options.examples,
    build(spec) {
      const count = Math.max(
        options.min,
        Math.min(options.max, options.items.length, Math.round(spec.number) || options.defaultNumber)
      );
      const chosen = shuffle(options.items, makeRandom(spec.seed)).slice(0, count);
      const puzzleRows = chosen.map((item, index) => ({
        cells: [String(index + 1), item.prompt, ""],
        blanks: [false, false, true],
      }));
      const answerRows = chosen.map((item, index) => ({
        cells: [String(index + 1), item.answer, item.note],
      }));

      return {
        puzzle: sheet([
          text("Work through each challenge and write your answer in the space provided.", { size: "small" }),
          table(puzzleRows, {
            header: ["#", "Challenge", "Your answer"],
            widths: [0.07, 0.68, 0.25],
          }),
        ]),
        answer: sheet([
          table(answerRows, {
            header: ["#", "Answer", "Why"],
            widths: [0.07, 0.24, 0.69],
          }),
        ]),
        stats: [{ label: options.fieldLabel ?? "Challenges", value: chosen.length }],
        answerNote: options.answerNote,
      };
    },
  };
}

const LATERAL_THINKING: BankItem[] = [
  {
    prompt: "A man pushes his car to a hotel and loses his fortune. What is happening?",
    answer: "He is playing Monopoly.",
    note: "The car is a token and the hotel is a property on the board.",
  },
  {
    prompt: "A woman takes a photograph of her husband, holds him underwater for several minutes, and then they go out to dinner. How?",
    answer: "She is developing the photograph in a darkroom.",
    note: "She “shoots” a picture and holds the print in developer, not her husband.",
  },
  {
    prompt: "A man lives on the tenth floor. Each morning he takes the lift to the seventh floor and walks the rest, unless it is raining or another person is in the lift. Why?",
    answer: "He is short and can only reach the seventh-floor button.",
    note: "On rainy days his umbrella lets him press the tenth-floor button; another person can press it for him.",
  },
  {
    prompt: "A man walks into a bar and asks for a glass of water. The bartender points a gun at him. The man says “Thank you” and leaves. Why?",
    answer: "He had hiccups and the fright cured them.",
    note: "The water was for his hiccups, not for drinking.",
  },
  {
    prompt: "Two fathers and two sons go fishing. Each catches one fish, yet they bring home only three fish. How?",
    answer: "They are a grandfather, a father and a son.",
    note: "The middle man is both a father and a son, so there are only three people.",
  },
  {
    prompt: "A man is found dead in a field with an unopened pack on his back. What happened?",
    answer: "His parachute failed to open.",
    note: "The pack is a parachute, not a backpack.",
  },
  {
    prompt: "A woman has two coins that add up to 30 cents. One of them is not a nickel. What are the coins?",
    answer: "A quarter and a nickel.",
    note: "The quarter is the coin that is not a nickel; the other coin is the nickel.",
  },
  {
    prompt: "A man drives a black car with no lights on. There are no streetlights and no moon, yet he stops for a woman crossing the road. How did he see her?",
    answer: "It is daytime.",
    note: "Darkness was never stated; only the car and lights were described.",
  },
  {
    prompt: "A man goes to a party, drinks a glass of punch, and leaves early. Everyone who drank the punch later dies, but he survives. Why?",
    answer: "The poison was in the ice, and he drank before it melted.",
    note: "The ice had not melted yet, so his early glass held no poison; the later drinks did.",
  },
];

const TRICKY_RIDDLES: BankItem[] = [
  { prompt: "What has 88 keys, three pedals, and cannot open a lock?", answer: "A piano.", note: "A piano's 88 keys are musical keys, and its pedals are not for locks." },
  { prompt: "What has a head and a tail but no body?", answer: "A coin.", note: "Heads and tails are the two sides." },
  { prompt: "What gets wetter the more it dries?", answer: "A towel.", note: "It absorbs water while drying something else." },
  { prompt: "What has hands but cannot clap?", answer: "A clock.", note: "The hands point to the time." },
  { prompt: "What has a shell that must be broken before you can cook it?", answer: "An egg.", note: "The shell must be cracked before the egg can be cooked." },
  { prompt: "What has many teeth but cannot bite, and is used on hair?", answer: "A comb.", note: "Its teeth are for untangling hair, not for biting." },
  { prompt: "What has pages of words but never speaks?", answer: "A book.", note: "It holds words on its pages without a voice." },
  { prompt: "What has one eye but cannot see, and is used for sewing?", answer: "A needle.", note: "The eye is the hole that the thread goes through." },
  { prompt: "What holds liquid, has a neck, but no head?", answer: "A bottle.", note: "The narrow top is called the neck, and there is no head above it." },
  { prompt: "What can travel around the world while staying in a corner?", answer: "A stamp.", note: "It stays in the corner of an envelope." },
  { prompt: "What has four legs and a flat top, and you eat at it?", answer: "A table.", note: "Its legs support the top, but it cannot walk." },
  { prompt: "What has a ring but no finger, and you use it to call someone?", answer: "A telephone.", note: "It rings to signal a call, but it has no hand or finger." },
];

const LATERAL_LOGIC: BankItem[] = [
  {
    prompt: "A bulb is in a closed room. Three switches are outside, and you may enter the room only once. How do you identify which switch controls the bulb?",
    answer: "Turn switch 1 on for a few minutes, then off. Turn switch 2 on and enter.",
    note: "The lit bulb is switch 2; a warm bulb is switch 1; a cold bulb is switch 3.",
  },
  {
    prompt: "Two doors lead out. One guard always tells the truth, the other always lies, and you do not know which is which. You may ask one guard one question. What do you ask?",
    answer: "Ask either guard: “Which door would the other guard say is safe?” Then take the opposite door.",
    note: "Both possible answers point to the unsafe door, so the opposite is safe.",
  },
  {
    prompt: "Three boxes are labelled Apples, Oranges and Mixed, but every label is wrong. You may draw one piece of fruit from one box. Which box do you choose?",
    answer: "Draw from the box labelled Mixed.",
    note: "Its label is wrong, so it holds only one fruit; that tells you the other two boxes.",
  },
  {
    prompt: "You have eight identical coins and one is heavier. Using a balance twice, how do you find the heavy coin?",
    answer: "Weigh three against three. If equal, weigh the remaining two. If not, weigh two of the heavier three.",
    note: "Each weighing narrows the heavy coin to at most three candidates.",
  },
  {
    prompt: "Two ropes each burn for exactly 60 minutes, but unevenly. Using both ropes, how do you measure 45 minutes?",
    answer: "Light both ends of one rope and one end of the other. When the first finishes, light the other end of the second.",
    note: "The first rope takes 30 minutes; the second then has 30 minutes left and burns in 15.",
  },
  {
    prompt: "A man has three daughters, and each daughter has one brother. How many children does he have?",
    answer: "Four.",
    note: "The three daughters share the same brother.",
  },
  {
    prompt: "One hundred closed doors are numbered 1 to 100. Person 1 toggles every door, person 2 toggles every second door, and so on. Which doors are open at the end?",
    answer: "The perfect squares: 1, 4, 9, 16, 25, 36, 49, 64, 81 and 100.",
    note: "Only square-numbered doors are toggled an odd number of times.",
  },
  {
    prompt: "A farmer has 17 sheep. All but 9 run away. How many are left?",
    answer: "Nine.",
    note: "“All but 9” means nine remain; the rest ran away.",
  },
];

const IMPOSSIBLE_QUESTIONS: BankItem[] = [
  {
    prompt: "Can a man marry his widow's sister?",
    answer: "No.",
    note: "If she is his widow, he is already dead.",
  },
  {
    prompt: "How much dirt is in a hole that is 3 metres long, 3 metres wide and 3 metres deep?",
    answer: "None.",
    note: "A hole is empty space; the dirt has been removed.",
  },
  {
    prompt: "Which weighs more: a pound of feathers or a pound of bricks?",
    answer: "They weigh the same.",
    note: "Both are one pound; only their volume differs.",
  },
  {
    prompt: "How many months of the year have 28 days?",
    answer: "All 12.",
    note: "Every month has at least 28 days.",
  },
  {
    prompt: "A rooster lays an egg on the peak of a roof. Which side rolls off?",
    answer: "Neither.",
    note: "Roosters do not lay eggs.",
  },
  {
    prompt: "What is the beginning of eternity, the end of time, the beginning of every end and the end of every place?",
    answer: "The letter E.",
    note: "It begins “eternity” and “every end”, and ends “time” and “place”.",
  },
  {
    prompt: "What can you hold without ever touching it?",
    answer: "Your breath.",
    note: "You can hold your breath without holding anything physical.",
  },
  {
    prompt: "What question can you never answer “Yes” to?",
    answer: "“Are you asleep?”",
    note: "If you are asleep, you cannot answer; if you answer, you are awake.",
  },
  {
    prompt: "Can you name three consecutive days without using Monday, Tuesday, Wednesday, Thursday, Friday, Saturday or Sunday?",
    answer: "Yesterday, today and tomorrow.",
    note: "They are consecutive days, but not named weekdays.",
  },
  {
    prompt: "What is so fragile that saying its name breaks it?",
    answer: "Silence.",
    note: "The moment you speak the word, the silence is gone.",
  },
];

const LATERAL_NUMBERS: BankItem[] = [
  {
    prompt: "Using four 4s and any standard operations, make 5.",
    answer: "(4 × 4 + 4) ÷ 4 = 5.",
    note: "Four 4s are used exactly once each.",
  },
  {
    prompt: "Using three 3s, make 24.",
    answer: "3^3 − 3 = 24.",
    note: "Three 3s: the base, the exponent and the subtracted 3.",
  },
  {
    prompt: "A bat and a ball cost £1.10 together. The bat costs £1 more than the ball. How much is the ball?",
    answer: "5p.",
    note: "The bat is £1.05; £1.05 + £0.05 = £1.10 and the difference is £1.",
  },
  {
    prompt: "Five machines make five widgets in five minutes. How long do 100 machines take to make 100 widgets?",
    answer: "Five minutes.",
    note: "Each machine makes one widget in five minutes, so 100 work in parallel.",
  },
  {
    prompt: "A father is four times as old as his son. In 20 years he will be twice as old. How old are they now?",
    answer: "Father 40, son 10.",
    note: "In 20 years: 60 and 30, and 60 is twice 30.",
  },
  {
    prompt: "A two-digit number has digits that add to 9. Reversing the digits makes the number 27 larger. What is the number?",
    answer: "36.",
    note: "3 + 6 = 9 and 63 − 36 = 27.",
  },
  {
    prompt: "Three consecutive whole numbers add to 72. What are they?",
    answer: "23, 24 and 25.",
    note: "Their average is 24, so they are 23, 24 and 25.",
  },
  {
    prompt: "A snail climbs 3 metres each day and slips 2 metres each night. How many days does it take to escape a 10-metre well?",
    answer: "Eight days.",
    note: "After seven nights it is at 7 m; on day eight it climbs to 10 m and escapes.",
  },
  {
    prompt: "Divide 30 by one half, then add 10. What is the result?",
    answer: "70.",
    note: "30 ÷ 0.5 = 60, and 60 + 10 = 70.",
  },
  {
    prompt: "How many times does the digit 9 appear when you write the numbers 1 to 100?",
    answer: "20 times.",
    note: "Ten times in the units place and ten times in the tens place.",
  },
];

const BRAIN_TEASERS: BankItem[] = [
  {
    prompt: "What has cities but no houses, forests but no trees, and water but no fish?",
    answer: "A map.",
    note: "Maps represent places without containing them.",
  },
  {
    prompt: "What comes once in a minute, twice in a moment, but never in a thousand years?",
    answer: "The letter M.",
    note: "“Minute” has one M, “moment” has two, and “thousand years” has none.",
  },
  {
    prompt: "A word has six letters. Remove one letter and twelve remains. What is the word?",
    answer: "Dozens.",
    note: "Remove the S and “dozen” remains, which means twelve.",
  },
  {
    prompt: "What five-letter word becomes shorter when you add two letters?",
    answer: "Short.",
    note: "Add E and R to make “shorter”.",
  },
  {
    prompt: "I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?",
    answer: "An echo.",
    note: "An echo returns sound and needs air to travel.",
  },
  {
    prompt: "What fills a room with brightness but takes up no space?",
    answer: "Light.",
    note: "Light brightens the whole room without occupying any volume.",
  },
  {
    prompt: "What has a spine but no bones?",
    answer: "A book.",
    note: "The spine is the bound edge of a book.",
  },
  {
    prompt: "What is full of holes but still holds water?",
    answer: "A sponge.",
    note: "Its pores hold water even though they are holes.",
  },
  {
    prompt: "What goes up but never comes down?",
    answer: "Your age.",
    note: "Age increases and never decreases.",
  },
  {
    prompt: "What has one horn and gives milk?",
    answer: "A milk truck.",
    note: "The horn is a vehicle horn; the truck carries milk.",
  },
  {
    prompt: "What can you catch but not throw?",
    answer: "A cold.",
    note: "You can catch a cold, but you cannot throw one.",
  },
];

const lateralThinking = bankTool({
  slug: "lateral-thinking",
  tagline: "Short situations that need a sideways explanation.",
  instructions: "Read each situation and write the explanation that makes every detail fit. There may be a surprising answer, but it must explain all the facts.",
  items: LATERAL_THINKING,
  min: 5,
  max: 8,
  defaultNumber: 6,
  examples: [
    { label: "Six situations", spec: { number: 6 } },
    { label: "Eight situations", spec: { number: 8 } },
  ],
  answerNote: "Answer key — explanations for every situation",
});

const trickyRiddles = bankTool({
  slug: "tricky-riddles",
  tagline: "Word riddles with answers hiding in plain sight.",
  instructions: "Read each riddle carefully and write your answer on the line. The answer key gives the solution and the wordplay behind it.",
  fieldLabel: "Riddles",
  items: TRICKY_RIDDLES,
  min: 5,
  max: 10,
  defaultNumber: 8,
  examples: [
    { label: "Eight riddles", spec: { number: 8 } },
    { label: "Ten riddles", spec: { number: 10 } },
  ],
  answerNote: "Answer key — riddle answers and wordplay",
});

const lateralLogic = bankTool({
  slug: "lateral-logic",
  tagline: "Short logic challenges with one defensible solution.",
  instructions: "Work out the answer that satisfies every condition. Write the answer and the reasoning that proves it.",
  fieldLabel: "Challenges",
  items: LATERAL_LOGIC,
  min: 5,
  max: 7,
  defaultNumber: 6,
  examples: [
    { label: "Six challenges", spec: { number: 6 } },
    { label: "Seven challenges", spec: { number: 7 } },
  ],
  answerNote: "Answer key — answers and the deduction behind them",
});

const impossibleQuestions = bankTool({
  slug: "impossible-questions",
  tagline: "Questions that sound impossible until you read them closely.",
  instructions: "Answer each question literally. The trick is usually in a word or an assumption; explain the assumption in your answer.",
  fieldLabel: "Questions",
  items: IMPOSSIBLE_QUESTIONS,
  min: 5,
  max: 8,
  defaultNumber: 6,
  examples: [
    { label: "Six questions", spec: { number: 6 } },
    { label: "Eight questions", spec: { number: 8 } },
  ],
  answerNote: "Answer key — literal answers and explanations",
});

const lateralNumbers = bankTool({
  slug: "lateral-numbers",
  tagline: "Number puzzles where the obvious answer is usually wrong.",
  instructions: "Solve each number puzzle and show the arithmetic or reasoning. Check that your answer satisfies every condition, not just the first one.",
  fieldLabel: "Puzzles",
  items: LATERAL_NUMBERS,
  min: 5,
  max: 8,
  defaultNumber: 6,
  examples: [
    { label: "Six puzzles", spec: { number: 6 } },
    { label: "Eight puzzles", spec: { number: 8 } },
  ],
  answerNote: "Answer key — answers with the arithmetic",
});

const matchstickEquations: LabToolConfig = {
  slug: "matchstick-equations",
  tagline: "A bank of false equations, each repaired with one match.",
  instructions: "Move exactly one match in each equation to make it true. You may change a digit or a sign, but you may not add or remove a match. Some equations can be repaired in more than one way; any single valid move counts.",
  fields: [{ key: "number", label: "Equations", min: 4, max: 10 }],
  defaults: { number: 8 },
  examples: [
    { label: "Eight equations", spec: { number: 8 } },
    { label: "Ten equations", spec: { number: 10 } },
  ],
  build(spec) {
    const pool = matchstickPool();
    const random = makeRandom(spec.seed + 17);
    const count = Math.max(4, Math.min(10, Math.round(spec.number) || 8, pool.length));
    const chosen = shuffle(pool, random).slice(0, count);
    const puzzleRows = chosen.map((item, index) => ({
      cells: [String(index + 1), item.equation, ""],
      blanks: [false, false, true],
    }));
    const answerRows = chosen.map((item, index) => ({
      cells: [String(index + 1), item.result, item.note],
    }));
    return {
      puzzle: sheet([
        text("Move exactly one match in each equation to repair it. More than one repair may be possible.", { size: "small" }),
        table(puzzleRows, {
          header: ["#", "False equation", "Your move"],
          widths: [0.07, 0.35, 0.58],
        }),
      ]),
      answer: sheet([
        table(answerRows, {
                      header: ["#", "Corrected equation", "One valid move"],
          widths: [0.07, 0.28, 0.65],
        }),
      ]),
      stats: [
        { label: "Equations", value: chosen.length },
        { label: "Matches moved", value: 1 },
      ],
      warning: chosen.length < 4 ? "Not enough equations were available — try Reshuffle." : undefined,
      answerNote: "Answer key — corrected equations and one valid move for each",
    };
  },
};

const brainTeaserChallenges = bankTool({
  slug: "brain-teaser-challenges",
  tagline: "A mixed set of short challenges for a quick brain workout.",
  instructions: "Solve each challenge and write your answer on the line. The challenges mix wordplay, numbers and careful reading.",
  items: BRAIN_TEASERS,
  min: 5,
  max: 10,
  defaultNumber: 8,
  examples: [
    { label: "Eight challenges", spec: { number: 8 } },
    { label: "Ten challenges", spec: { number: 10 } },
  ],
  answerNote: "Answer key — answers and the trick behind each one",
});

export const brainAFamily: LabToolConfig[] = [
  lateralThinking,
  trickyRiddles,
  lateralLogic,
  impossibleQuestions,
  lateralNumbers,
  matchstickEquations,
  brainTeaserChallenges,
];
