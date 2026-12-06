import { cardNumber, cardRandom, cleanTitle, parseCardLines, shuffleCards, splitCardLine } from "../sheet";
import type { CardFace, CardToolConfig } from "../types";

const TONES: Record<string, string> = {
  silly: "Silly",
  deep: "Deep",
  everyday: "Everyday",
  food: "Food",
};

export const duelCard: CardToolConfig = {
  slug: "would-you-rather-card-maker",
  tagline: "Two-panel dilemma cards with a bold OR divider.",
  instructions:
    "Write one dilemma per line as Option A | Option B. Each card gives the two choices equal space and prints a big OR between them, so the table can argue properly.",
  fields: [
    {
      key: "lines",
      label: "Dilemmas",
      rows: 10,
      placeholder: "Have a tail that never stops wagging | Have ears that can hear tomorrow",
      hint: "Option A | Option B.",
    },
    {
      key: "option",
      label: "Tone",
      options: [
        { value: "silly", label: "Silly" },
        { value: "deep", label: "Deep" },
        { value: "everyday", label: "Everyday" },
        { value: "food", label: "Food" },
      ],
    },
    { key: "flag", label: "Shuffle the deck", hint: "Uses the deck seed, so the same seed always prints the same order." },
  ],
  defaults: {
    title: "Would You Rather",
    subtitle: "Table arguments in card form",
    lines: [
      "Have a tail that never stops wagging | Have ears that can hear tomorrow",
      "Always be ten minutes early | Always be ten minutes late",
      "Live in a treehouse | Live on a houseboat",
      "Only eat breakfast food forever | Only eat dinner food forever",
      "Know every song ever written | Speak every language ever spoken",
      "Have a rewind button for conversations | Have a pause button for arguments",
      "Never lose your keys again | Never miss a train again",
      "Have unlimited coffee | Have unlimited sleep",
      "Be able to fly slowly | Teleport once a day",
      "Read every book in the library | Remember everything you read",
    ].join("\n"),
    option: "silly",
    flag: false,
    seed: 23,
  },
  examples: [
    { label: "Silly dilemmas", spec: { title: "Would You Rather", subtitle: "Table arguments in card form", option: "silly", flag: false } },
    {
      label: "Dinner table",
      spec: {
        title: "Dinner Table Dilemmas",
        subtitle: "For people who talk with their hands",
        option: "food",
        flag: true,
        lines: [
          "Never eat cheese again | Never eat dessert again",
          "Have perfect coffee every morning | Have perfect bread every evening",
          "Only ever eat out | Only ever cook at home",
          "Live without garlic | Live without onions",
          "Have a chef for a week | Have a cleaner for a month",
          "Eat the same dinner for a year | Never repeat a meal for a year",
        ].join("\n"),
      },
    },
    {
      label: "Late-night questions",
      spec: {
        title: "Late-Night Questions",
        subtitle: "Deep end of the table",
        option: "deep",
        flag: true,
        lines: [
          "Know how your story ends | Choose how it ends",
          "Be understood completely | Understand everyone else",
          "Have one lifelong friend | Have a hundred good acquaintances",
          "Remember every mistake | Forget every compliment",
          "Change one thing about your past | See one thing about your future",
          "Be needed | Be free",
        ].join("\n"),
      },
    },
  ],
  size: "poker",
  build: (spec) => {
    const rows = parseCardLines(spec.lines).map((line) => splitCardLine(line, 2)).filter((row) => row[0] && row[1]);
    if (!rows.length) {
      return {
        deck: { title: spec.title, subtitle: spec.subtitle, faces: [] },
        stats: [{ label: "Cards", value: 0 }],
        warning: "Add at least one dilemma with two options separated by a pipe.",
      };
    }
    const ordered = spec.flag ? shuffleCards(rows, cardRandom(spec.seed)) : rows;
    const tone = TONES[spec.option] ?? "Silly";
    const faces: CardFace[] = ordered.map(([a, b], index) => ({
      style: "duel",
      eyebrow: tone,
      title: `${a} or ${b}`,
      choices: [a, b],
      footerRight: cardNumber(index, ordered.length),
      number: cardNumber(index, ordered.length),
    }));
    return {
      deck: { title: cleanTitle(spec.title, "Would You Rather"), subtitle: spec.subtitle, faces },
      stats: [
        { label: "Cards", value: faces.length },
        { label: "Possibilities", value: faces.length * 2 },
        { label: "Tone", value: tone },
      ],
      note: spec.flag ? "Shuffled — change the seed for a different order." : "Cards print in the order you wrote them.",
    };
  },
};
