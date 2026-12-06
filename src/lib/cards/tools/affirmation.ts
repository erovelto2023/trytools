import { cardNumber, cleanTitle, parseCardLines } from "../sheet";
import type { CardFace, CardToolConfig } from "../types";

const MOODS: Record<string, { label: string; action: string }> = {
  calm: { label: "Calm", action: "Take three slow breaths before you begin." },
  confidence: { label: "Confidence", action: "Say it out loud once, then write it down." },
  gratitude: { label: "Gratitude", action: "Name one thing you are grateful for today." },
  focus: { label: "Focus", action: "Choose one small next step and start it." },
};

export const affirmationCard: CardToolConfig = {
  slug: "affirmation-card-maker",
  tagline: "Centred affirmation cards with a reflection prompt and a small action.",
  instructions:
    "One affirmation per line. Every card gets the same reflection question and a themed action, so a printed set feels like a small deck rather than a poster.",
  fields: [
    {
      key: "lines",
      label: "Affirmations",
      rows: 10,
      placeholder: "I can take up space without apologising.",
      hint: "One per line; shorter lines print larger.",
    },
    {
      key: "text",
      label: "Reflection prompt",
      placeholder: "Where in your day could this be true, even a little?",
      hint: "Printed once on every card.",
    },
    {
      key: "option",
      label: "Mood",
      options: [
        { value: "calm", label: "Calm" },
        { value: "confidence", label: "Confidence" },
        { value: "gratitude", label: "Gratitude" },
        { value: "focus", label: "Focus" },
      ],
    },
    { key: "flag", label: "Print the numbered footer" },
  ],
  defaults: {
    title: "Morning Affirmations",
    subtitle: "A deck for slow starts",
    lines: [
      "I can take up space without apologising.",
      "I am allowed to do this slowly.",
      "My progress counts, even when it is quiet.",
      "I can ask for help and still be capable.",
      "Today I choose one thing and give it my attention.",
      "I am learning, and that is enough.",
      "I can rest before I have earned it.",
      "I trust the version of me that keeps showing up.",
    ].join("\n"),
    text: "Where in your day could this be true, even a little?",
    option: "calm",
    flag: true,
  },
  examples: [
    { label: "Morning calm", spec: { title: "Morning Affirmations", subtitle: "A deck for slow starts", option: "calm", flag: true } },
    {
      label: "Before a big day",
      spec: {
        title: "Before a Big Day",
        subtitle: "Confidence deck",
        option: "confidence",
        text: "What would you try if you knew you could stop at any time?",
        lines: [
          "I have prepared more than I think.",
          "I can be nervous and still be ready.",
          "One deep breath is a strategy.",
          "I do not need to be the loudest person in the room.",
          "I can begin before I feel certain.",
          "I will be kind to myself afterwards.",
        ].join("\n"),
      },
    },
    {
      label: "Gratitude practice",
      spec: {
        title: "Small Gratitudes",
        subtitle: "Evening deck",
        option: "gratitude",
        text: "What ordinary thing made today easier?",
        lines: [
          "There was something good in today.",
          "I noticed a small kindness.",
          "I can hold a hard day and a good moment at once.",
          "Someone helped me, and I let them.",
          "I made something better by paying attention.",
        ].join("\n"),
      },
    },
  ],
  size: "quote",
  build: (spec) => {
    const lines = parseCardLines(spec.lines);
    const mood = MOODS[spec.option] ?? MOODS.calm;
    if (!lines.length) {
      return {
        deck: { title: spec.title, subtitle: spec.subtitle, faces: [] },
        stats: [{ label: "Cards", value: 0 }],
        warning: "Add at least one affirmation.",
      };
    }
    const faces: CardFace[] = lines.map((line, index) => ({
      style: "quote",
      eyebrow: mood.label,
      title: line,
      body: spec.text,
      subtitle: mood.action,
      footerRight: spec.flag ? cardNumber(index, lines.length) : undefined,
      number: cardNumber(index, lines.length),
    }));
    return {
      deck: { title: cleanTitle(spec.title, "Affirmation Cards"), subtitle: spec.subtitle, faces },
      stats: [
        { label: "Cards", value: faces.length },
        { label: "Mood", value: mood.label },
        { label: "Size", value: '3" × 5"' },
      ],
      note: "These print two to a Letter sheet at full 3 × 5 size.",
    };
  },
};
