/**
 * Builds the slide deck behind the Habit Presentation Starter. The deck uses
 * the shared slide model, so the Slide Maker exporter turns it into a .pptx
 * without any extra work. Every function here is pure.
 */

import {
  newSlide,
  shapeElement,
  textElement,
  themeById,
  type Deck,
  type LayoutId,
  type Slide,
  type SlideElement,
  type Theme,
} from "../slides/types";
import { habitById, groupLabel, type Habit } from "./habits";

export type HabitDeckOptions = {
  title: string;
  subtitle: string;
  presenter: string;
  themeId: string;
  habitIds: string[];
  bookUrl: string;
};

/** Habits picked by default: one or two from most habit groups. */
export const DEFAULT_HABIT_IDS = [
  "sugary-drinks",
  "skipping-breakfast",
  "constant-snacking",
  "late-night-snacking",
  "eating-when-bored",
  "no-vegetables",
];

/** The three short points on the intro slide. */
export const INTRO_LINES = [
  "Small swaps are easier to keep than big rules.",
  "Each habit has a reason and a simple fix.",
  "Pick one habit and start with one swap today.",
];

export const DEFAULT_SUBTITLE = "A short guide to better everyday food choices";

function slide(
  layout: LayoutId,
  theme: Theme,
  deckTitle: string,
  elements: SlideElement[]
): Slide {
  return { ...newSlide(layout, theme, deckTitle), transition: "fade", elements };
}

function pickHabits(ids: string[]): Habit[] {
  const seen = new Set<string>();
  const list: Habit[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const habit = habitById(id);
    if (habit) list.push(habit);
  }
  return list;
}

/** A file name such as "bad-eating-habits.pptx". */
export function presentationFileName(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "bad-eating-habits"}.pptx`;
}

/** Builds a ready-to-export deck about the chosen eating habits. */
export function buildHabitDeck(options: HabitDeckOptions): Deck {
  const theme = themeById(options.themeId);
  const title = options.title.trim() || "Bad Eating Habits";
  const subtitle = options.subtitle.trim() || DEFAULT_SUBTITLE;
  const presenter = options.presenter.trim();
  const bookUrl = options.bookUrl.trim();
  const habits = pickHabits(options.habitIds);
  const slides: Slide[] = [];

  /* 1. Title slide */
  const titleElements: SlideElement[] = [
    shapeElement(theme, { x: 8, y: 26, w: 9, h: 1.1, radius: 6 }),
    textElement(title, theme, {
      x: 8,
      y: 31,
      w: 82,
      h: 21,
      size: 40,
      bold: true,
      font: theme.heading,
      lineHeight: 1.1,
    }),
    textElement(subtitle, theme, {
      x: 8,
      y: 55,
      w: 68,
      h: 11,
      size: 18,
      color: theme.muted,
    }),
  ];
  if (presenter) {
    titleElements.push(
      textElement(`By ${presenter}`, theme, {
        x: 8,
        y: 68,
        w: 68,
        h: 7,
        size: 14,
        color: theme.muted,
      })
    );
  }
  if (bookUrl) {
    titleElements.push(
      textElement(`More in the book: ${bookUrl}`, theme, {
        x: 8,
        y: 88,
        w: 84,
        h: 6,
        size: 11,
        color: theme.accent,
      })
    );
  }
  slides.push(slide("title", theme, title, titleElements));

  /* 2. Intro slide */
  slides.push(
    slide("titleBody", theme, title, [
      textElement("Why small habits matter", theme, {
        x: 7,
        y: 8,
        w: 86,
        h: 14,
        size: 32,
        bold: true,
        font: theme.heading,
      }),
      textElement(INTRO_LINES.join("\n"), theme, {
        x: 7,
        y: 29,
        w: 82,
        h: 52,
        size: 20,
        bullets: true,
        lineHeight: 1.5,
      }),
    ])
  );

  /* 3. One slide per habit */
  for (const habit of habits) {
    slides.push(
      slide("titleBody", theme, title, [
        textElement(groupLabel(habit.group).toUpperCase(), theme, {
          x: 7,
          y: 7,
          w: 60,
          h: 5,
          size: 12,
          bold: true,
          color: theme.accent,
        }),
        textElement(habit.title, theme, {
          x: 7,
          y: 13,
          w: 86,
          h: 13,
          size: 30,
          bold: true,
          font: theme.heading,
          lineHeight: 1.1,
        }),
        textElement(`Why it matters: ${habit.why}`, theme, {
          x: 7,
          y: 28,
          w: 86,
          h: 10,
          size: 17,
        }),
        shapeElement(theme, { x: 7, y: 41, w: 86, h: 26, fill: theme.surface, radius: 8 }),
        textElement(`The fix: ${habit.fix}`, theme, {
          x: 10,
          y: 44.5,
          w: 80,
          h: 9,
          size: 17,
          bold: true,
        }),
        textElement(`Swaps: ${habit.swaps.join(" · ")}`, theme, {
          x: 10,
          y: 55.5,
          w: 80,
          h: 10,
          size: 15,
          color: theme.muted,
        }),
      ])
    );
  }

  /* 4. Closing slide */
  const closing: SlideElement[] = [
    textElement("Your first swap", theme, {
      x: 10,
      y: 26,
      w: 80,
      h: 14,
      size: 40,
      bold: true,
      align: "center",
      font: theme.heading,
    }),
    textElement("Pick one habit.\nChoose one swap.\nTry it for a week.", theme, {
      x: 10,
      y: 44,
      w: 80,
      h: 20,
      size: 20,
      align: "center",
      color: theme.muted,
      lineHeight: 1.4,
    }),
    shapeElement(theme, { x: 46, y: 67, w: 8, h: 0.7, radius: 6 }),
  ];
  if (bookUrl) {
    closing.push(
      textElement(`More in the book: ${bookUrl}`, theme, {
        x: 10,
        y: 76,
        w: 80,
        h: 8,
        size: 14,
        align: "center",
        color: theme.accent,
      })
    );
  }
  slides.push(slide("section", theme, title, closing));

  return { title, theme: theme.id, slides };
}

/** One heading per slide, for the outline list in the tool. */
export function deckOutline(deck: Deck): string[] {
  return deck.slides.map((item) => {
    const heading = item.elements.find(
      (element) => element.type === "text" && (element.size ?? 0) >= 24
    );
    return heading?.text?.trim() || "Slide";
  });
}
