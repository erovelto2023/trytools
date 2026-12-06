import { cardNumber, cleanTitle, parseCardLines, splitCardLine } from "../sheet";
import type { CardFace, CardToolConfig } from "../types";

const CATEGORIES: Record<string, { label: string; meta: string }> = {
  party: { label: "Party", meta: "3+ players · 10 min · 5 points" },
  family: { label: "Family", meta: "2+ players · 15 min · 3 points" },
  classroom: { label: "Classroom", meta: "Teams · 10 min · 5 points" },
  solo: { label: "Solo", meta: "1 player · 5 min · 1 point" },
};

export const challengeCard: CardToolConfig = {
  slug: "challenge-card-maker",
  tagline: "Party challenge cards with a rule, difficulty pips and a scoring line.",
  instructions:
    "One challenge per line as Title | Rule. Pick a setting for the time and points line, then set the difficulty once for the whole deck or vary it card by card by changing the number between decks.",
  fields: [
    {
      key: "lines",
      label: "Challenges",
      rows: 9,
      placeholder: "Human Pyramid | Build a three-person pyramid without anyone's feet touching the floor.",
      hint: "Title | Rule.",
    },
    { key: "text", label: "Fallback rule", placeholder: "Do it in 30 seconds with no props.", hint: "Used when a line has no rule after the pipe." },
    { key: "number", label: "Difficulty (1–5)", min: 1, max: 5, step: 1 },
    {
      key: "option",
      label: "Setting",
      options: [
        { value: "party", label: "Party" },
        { value: "family", label: "Family" },
        { value: "classroom", label: "Classroom" },
        { value: "solo", label: "Solo" },
      ],
    },
    { key: "flag", label: "Print difficulty pips" },
  ],
  defaults: {
    title: "The Party Deck",
    subtitle: "40 small dares",
    lines: [
      "Human Pyramid | Build a three-person pyramid without anyone's feet touching the floor.",
      "Silent Order | Line up by birthday month without speaking or writing anything down.",
      "One Breath | Say the alphabet backwards in a single breath. Someone else keeps time.",
      "Table Fort | Build a shelter using only what is already on the table.",
      "Copycat | Copy another player's walk until they notice. You have 60 seconds.",
      "Two Truths | Tell three facts about yourself; the group guesses the lie.",
      "Pen Balance | Balance a pen on the back of your hand for ten seconds.",
      "Sound Effect | Act out a household appliance while the group guesses it.",
      "Paper Bridge | Span a 20 cm gap with one sheet of paper and a single piece of tape.",
    ].join("\n"),
    text: "Do it in 30 seconds with no props.",
    number: 3,
    option: "party",
    flag: true,
  },
  examples: [
    { label: "Party deck", spec: { title: "The Party Deck", subtitle: "40 small dares", option: "party", number: 3, flag: true } },
    {
      label: "Classroom starters",
      spec: {
        title: "Five-Minute Starters",
        subtitle: "Classroom challenges",
        option: "classroom",
        number: 2,
        flag: true,
        text: "Finish before the timer ends; the whole team must agree.",
        lines: [
          "Word Chain | Build a chain of ten words where each starts with the last letter of the one before.",
          "Desk Sort | Arrange five objects by weight without touching them.",
          "Explain It | Describe a triangle without using the words side, angle or shape.",
          "Memory Tray | Study six objects for 20 seconds, then name them from memory.",
          "Silent Count | Count to 20 as a group without two people speaking at once.",
        ].join("\n"),
      },
    },
    {
      label: "Road trip dares",
      spec: {
        title: "Road Trip Dares",
        subtitle: "For long back seats",
        option: "family",
        number: 2,
        lines: [
          "Sign Spotter | Find three road signs with a number in them before the next town.",
          "Alphabet Hunt | Spot something beginning with each letter from A to F.",
          "Story Round | Add one sentence each to a story until someone repeats a word.",
          "Colour Count | Count every red car for two minutes without losing track.",
        ].join("\n"),
      },
    },
  ],
  size: "poker",
  build: (spec) => {
    const rows = parseCardLines(spec.lines).map((line) => splitCardLine(line, 2)).filter((row) => row[0]);
    const category = CATEGORIES[spec.option] ?? CATEGORIES.party;
    const difficulty = Math.min(5, Math.max(1, Math.round(spec.number || 3)));
    if (!rows.length) {
      return {
        deck: { title: spec.title, subtitle: spec.subtitle, faces: [] },
        stats: [{ label: "Cards", value: 0 }],
        warning: "Add at least one challenge.",
      };
    }
    const faces: CardFace[] = rows.map(([name, rule], index) => ({
      style: "challenge",
      eyebrow: category.label,
      title: name,
      subtitle: category.label,
      body: rule || spec.text,
      meta: category.meta,
      pips: spec.flag ? difficulty : 0,
      footerLeft: `${category.label} challenge`,
      footerRight: cardNumber(index, rows.length),
      number: cardNumber(index, rows.length),
    }));
    return {
      deck: { title: cleanTitle(spec.title, "Challenge Cards"), subtitle: spec.subtitle, faces },
      stats: [
        { label: "Cards", value: faces.length },
        { label: "Difficulty", value: `${difficulty} / 5` },
        { label: "Setting", value: category.label },
      ],
      note: "The same rule text scales to fit; very long rules print smaller rather than spilling off the card.",
    };
  },
};
