import { cleanTitle, parseCardLines } from "../sheet";
import type { CardFace, CardToolConfig } from "../types";

const COURSES = [
  { value: "breakfast", label: "Breakfast" },
  { value: "main", label: "Main" },
  { value: "dessert", label: "Dessert" },
  { value: "baking", label: "Baking" },
];

const COURSE_LABEL: Record<string, string> = {
  breakfast: "Breakfast",
  main: "Main",
  dessert: "Dessert",
  baking: "Baking",
};

export const recipeCard: CardToolConfig = {
  slug: "recipe-card-maker",
  tagline: "Landscape recipe cards with ingredients and numbered method columns.",
  instructions:
    "Write the ingredients one per line and the method one step per line. The card lays them out in two columns at 6 × 4 inches, the size of a standard recipe box card.",
  fields: [
    {
      key: "lines",
      label: "Ingredients",
      rows: 9,
      placeholder: "250 g orzo\n1 lemon\nHandful of parsley",
      hint: "One per line; quantities first reads best.",
    },
    {
      key: "text",
      label: "Method",
      rows: 8,
      placeholder: "Boil the orzo until just tender.\nZest the lemon into the pan.\nFold through the parsley.",
      hint: "One step per line; numbering is automatic.",
    },
    { key: "number", label: "Serves", min: 1, max: 12, step: 1 },
    { key: "option", label: "Course", options: COURSES },
  ],
  defaults: {
    title: "Lemon Orzo",
    subtitle: "A recipe card from the home collection",
    lines: [
      "250 g orzo",
      "1 lemon, zest and juice",
      "2 tbsp olive oil",
      "60 g feta, crumbled",
      "Handful of parsley, chopped",
      "1 clove garlic, grated",
      "Salt and black pepper",
      "250 ml hot stock",
    ].join("\n"),
    text: [
      "Warm the oil in a wide pan and soften the garlic for one minute.",
      "Add the orzo and stir until every grain is glossy.",
      "Pour in the stock and simmer for eight minutes, stirring now and then.",
      "Take the pan off the heat and fold through the lemon zest and juice.",
      "Crumble the feta over the top and finish with parsley and pepper.",
      "Rest for two minutes before serving so the orzo can absorb the last of the stock.",
    ].join("\n"),
    number: 4,
    option: "main",
  },
  examples: [
    { label: "Lemon orzo", spec: { title: "Lemon Orzo", subtitle: "A recipe card from the home collection", option: "main", number: 4 } },
    {
      label: "Brown butter cookies",
      spec: {
        title: "Brown Butter Cookies",
        subtitle: "Makes 18 · 30 minutes",
        option: "baking",
        number: 9,
        lines: [
          "150 g unsalted butter",
          "120 g light brown sugar",
          "80 g caster sugar",
          "1 egg plus 1 yolk",
          "1 tsp vanilla paste",
          "220 g plain flour",
          "1/2 tsp bicarbonate of soda",
          "150 g dark chocolate, chopped",
          "Flaky salt, to finish",
        ].join("\n"),
        text: [
          "Brown the butter in a small pan until it smells nutty, then cool for ten minutes.",
          "Beat in both sugars until the mixture looks glossy.",
          "Add the egg, yolk and vanilla and beat again.",
          "Fold in the flour, bicarbonate and chocolate until just combined.",
          "Chill the dough for 30 minutes and heat the oven to 180 C.",
          "Scoop onto trays, space well apart and bake for 11 minutes.",
          "Sprinkle with flaky salt while the cookies are still warm.",
        ].join("\n"),
      },
    },
    {
      label: "Weekend breakfast",
      spec: {
        title: "Yoghurt Flatbreads",
        subtitle: "Breakfast collection",
        option: "breakfast",
        number: 2,
        lines: ["250 g self-raising flour", "250 g thick yoghurt", "1 tsp salt", "1 tbsp olive oil", "Butter, for the pan"].join("\n"),
        text: [
          "Mix the flour, yoghurt and salt into a soft dough.",
          "Rest the dough for ten minutes while the pan heats.",
          "Divide into six balls and roll each one thin.",
          "Cook for two minutes a side until blistered.",
          "Brush with butter and keep warm under a cloth.",
        ].join("\n"),
      },
    },
  ],
  size: "recipe",
  build: (spec) => {
    const ingredients = parseCardLines(spec.lines, 20);
    const method = parseCardLines(spec.text, 16);
    const course = COURSE_LABEL[spec.option] ?? "Main";
    const title = cleanTitle(spec.title, "Weeknight Recipe");
    if (!ingredients.length && !method.length) {
      return {
        deck: { title, subtitle: spec.subtitle, faces: [] },
        stats: [{ label: "Cards", value: 0 }],
        warning: "Add ingredients or method steps.",
      };
    }
    const sections = [
      { title: "Ingredients", lines: ingredients },
      { title: "Method", lines: method },
    ].filter((section) => section.lines.length);
    const face: CardFace = {
      style: "recipe",
      eyebrow: course,
      title,
      meta: `Serves ${Math.max(1, Math.round(spec.number || 1))} · ${course}`,
      sections,
      body: sections.map((section) => section.title).join(" · "),
      footerRight: spec.subtitle || "From the kitchen",
    };
    return {
      deck: { title, subtitle: spec.subtitle, faces: [face] },
      stats: [
        { label: "Ingredients", value: ingredients.length },
        { label: "Steps", value: method.length },
        { label: "Serves", value: Math.max(1, Math.round(spec.number || 1)) },
      ],
      note: "Two 6 × 4 cards print on a Letter sheet. Print a second copy for the kitchen drawer.",
    };
  },
};
