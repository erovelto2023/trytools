import { cardNumber, cleanTitle, parseCardLines, splitCardLine } from "../sheet";
import type { CardFace, CardToolConfig } from "../types";

const SUBJECTS = [
  { value: "general", label: "General" },
  { value: "science", label: "Science" },
  { value: "history", label: "History" },
  { value: "language", label: "Languages" },
  { value: "maths", label: "Maths" },
];

const SUBJECT_LABEL: Record<string, string> = {
  general: "General",
  science: "Science",
  history: "History",
  language: "Languages",
  maths: "Maths",
};

export const flashCard: CardToolConfig = {
  slug: "flashcard-maker",
  tagline: "Two-sided study cards with a term on the front and the answer on the back.",
  instructions:
    "One card per line as Term | Definition | Example. The front stays deliberately spare; the back carries the definition and a worked example. Print the backs mirrored for duplex printing.",
  fields: [
    {
      key: "lines",
      label: "Cards",
      rows: 9,
      placeholder: "Photosynthesis | How plants turn light, water and carbon dioxide into sugar. | A leaf in sunlight releases oxygen.",
      hint: "Term | Definition | Example.",
    },
    {
      key: "text",
      label: "Front hint",
      placeholder: "Say the definition before you flip.",
      hint: "Small line under the term on every front.",
    },
    { key: "option", label: "Subject", options: SUBJECTS },
    { key: "flag", label: "Number the cards" },
  ],
  defaults: {
    title: "Biology Basics",
    subtitle: "Unit 3 flashcards",
    lines: [
      "Photosynthesis | How plants turn light, water and carbon dioxide into sugar. | A leaf left in sunlight gives off oxygen.",
      "Osmosis | The movement of water across a membrane from high to low concentration. | A raisin plumps up in warm water.",
      "Mitochondria | The cell structure that releases energy from food. | Muscle cells hold more of them than skin cells.",
      "Enzyme | A protein that speeds up a reaction without being used up. | Amylase breaks starch into sugar in your mouth.",
      "Diffusion | Particles spreading from crowded areas to emptier ones. | Opening a window clears cooking smells.",
      "Chlorophyll | The green pigment that captures light for photosynthesis. | Leaves look green because it reflects green light.",
      "Cell Wall | A stiff outer layer that gives plant cells their shape. | Celery stays crisp because its walls hold water.",
      "Respiration | The reaction that releases energy from glucose. | Your breathing rate rises when you run.",
    ].join("\n"),
    text: "Say the definition before you flip.",
    option: "science",
    flag: true,
  },
  examples: [
    { label: "Biology basics", spec: { title: "Biology Basics", subtitle: "Unit 3 flashcards", option: "science", flag: true } },
    {
      label: "French verbs",
      spec: {
        title: "French Verbs",
        subtitle: "First hundred",
        option: "language",
        flag: true,
        text: "Conjugate it out loud before you flip.",
        lines: [
          "Être | To be. Irregular in almost every tense. | Je suis, tu es, il est.",
          "Avoir | To have. Also used to build the past tense. | J'ai mangé.",
          "Aller | To go. Irregular; takes être in the past. | Je vais au marché.",
          "Faire | To do or to make. | Je fais mes devoirs.",
          "Pouvoir | To be able to. Stem changes across forms. | Je peux venir.",
          "Vouloir | To want. | Je veux un café.",
        ].join("\n"),
      },
    },
    {
      label: "History dates",
      spec: {
        title: "Turning Points",
        subtitle: "Dates and consequences",
        option: "history",
        flag: true,
        text: "Date first, then the consequence.",
        lines: [
          "1066 | Norman conquest of England begins. | Changed English law, language and land ownership.",
          "1215 | Magna Carta is sealed. | Limited royal power and set out due process.",
          "1453 | Constantinople falls. | Ottoman control reshaped trade routes to the east.",
          "1776 | American Declaration of Independence. | Colonies framed government as consent of the governed.",
          "1789 | French Revolution begins. | Ended absolute monarchy in France.",
        ].join("\n"),
      },
    },
  ],
  size: "quote",
  build: (spec) => {
    const rows = parseCardLines(spec.lines).map((line) => splitCardLine(line, 3)).filter((row) => row[0] && row[1]);
    const subject = SUBJECT_LABEL[spec.option] ?? "General";
    if (!rows.length) {
      return {
        deck: { title: spec.title, subtitle: spec.subtitle, faces: [] },
        stats: [{ label: "Cards", value: 0 }],
        warning: "Add at least one term and definition.",
      };
    }
    const faces: CardFace[] = [];
    const backs: CardFace[] = [];
    rows.forEach(([term, definition, example], index) => {
      const number = cardNumber(index, rows.length);
      faces.push({
        style: "flash",
        eyebrow: subject,
        title: term,
        subtitle: spec.text,
        footerRight: spec.flag ? number : undefined,
        number,
      });
      backs.push({
        style: "flashBack",
        eyebrow: subject,
        title: term,
        body: definition,
        sections: example ? [{ title: "Example", lines: [example] }] : [],
        footerRight: spec.flag ? number : undefined,
        number,
      });
    });
    return {
      deck: { title: cleanTitle(spec.title, "Flashcards"), subtitle: spec.subtitle, faces, backs },
      stats: [
        { label: "Cards", value: faces.length },
        { label: "Sides", value: faces.length * 2 },
        { label: "Subject", value: subject },
      ],
      note: "Use the Backs toggle to add the mirrored answer sheets, then print double-sided along the long edge.",
    };
  },
};
