/**
 * The slide deck model. One deck holds 16:9 slides, each made of absolutely
 * placed boxes measured in percent of the slide. The same numbers drive the
 * editor, the PDF export and the PPTX export, so nothing drifts.
 */

/** PowerPoint measures length in EMU: 914400 to the inch. */
export const EMU_PER_INCH = 914400;
/** A widescreen slide is exactly 12192000 x 6858000 EMU (13.333 x 7.5 inches). */
export const SLIDE_WIDTH_IN = 12192000 / EMU_PER_INCH;
export const SLIDE_HEIGHT_IN = 6858000 / EMU_PER_INCH;

export type FontId = "sans" | "serif" | "times" | "mono" | "rounded" | "display";

export type FontOption = {
  id: FontId;
  label: string;
  /** CSS font stack used by the editor and the PDF. */
  stack: string;
  /** The typeface name written into the PPTX. */
  pptx: string;
};

export const FONTS: FontOption[] = [
  {
    id: "sans",
    label: "Sans (Segoe UI)",
    stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    pptx: "Segoe UI",
  },
  { id: "serif", label: "Serif (Georgia)", stack: 'Georgia, "Times New Roman", serif', pptx: "Georgia" },
  { id: "times", label: "Times New Roman", stack: '"Times New Roman", Times, serif', pptx: "Times New Roman" },
  { id: "mono", label: "Mono (Courier New)", stack: '"Courier New", Courier, monospace', pptx: "Courier New" },
  { id: "rounded", label: "Trebuchet MS", stack: '"Trebuchet MS", "Segoe UI", sans-serif', pptx: "Trebuchet MS" },
  { id: "display", label: "Arial Black", stack: '"Arial Black", "Segoe UI", sans-serif', pptx: "Arial Black" },
];

export function fontStack(id: FontId | undefined): string {
  return (FONTS.find((font) => font.id === id) ?? FONTS[0]).stack;
}

export function fontPptx(id: FontId | undefined): string {
  return (FONTS.find((font) => font.id === id) ?? FONTS[0]).pptx;
}

export type ThemeId = "studio" | "midnight" | "sand" | "forest" | "rose";

export type Theme = {
  id: ThemeId;
  label: string;
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  surface: string;
  heading: FontId;
  body: FontId;
};

export const THEMES: Theme[] = [
  {
    id: "studio",
    label: "Studio blue",
    bg: "#ffffff",
    ink: "#0f172a",
    muted: "#64748b",
    accent: "#2563eb",
    surface: "#eff6ff",
    heading: "sans",
    body: "sans",
  },
  {
    id: "midnight",
    label: "Midnight",
    bg: "#0f172a",
    ink: "#f8fafc",
    muted: "#94a3b8",
    accent: "#38bdf8",
    surface: "#1e293b",
    heading: "sans",
    body: "sans",
  },
  {
    id: "sand",
    label: "Warm sand",
    bg: "#faf6ef",
    ink: "#2b2118",
    muted: "#8a7866",
    accent: "#b45309",
    surface: "#f1e7d6",
    heading: "serif",
    body: "sans",
  },
  {
    id: "forest",
    label: "Forest",
    bg: "#f4f8f2",
    ink: "#14281d",
    muted: "#5d7261",
    accent: "#15803d",
    surface: "#e4ecdf",
    heading: "serif",
    body: "sans",
  },
  {
    id: "rose",
    label: "Rose",
    bg: "#fff6f7",
    ink: "#3b1220",
    muted: "#8f6672",
    accent: "#be123c",
    surface: "#fbe3e8",
    heading: "sans",
    body: "sans",
  },
];

export function themeById(id: string | undefined): Theme {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

export type ElementType = "text" | "shape" | "image" | "table" | "html";
export type HAlign = "left" | "center" | "right";
export type VAlign = "top" | "middle" | "bottom";
export type ImageFit = "contain" | "cover";
export type Transition = "none" | "fade" | "push" | "wipe";

export const TRANSITIONS: { id: Transition; label: string }[] = [
  { id: "none", label: "No transition" },
  { id: "fade", label: "Fade" },
  { id: "push", label: "Push" },
  { id: "wipe", label: "Wipe" },
];

export type SlideElement = {
  id: string;
  type: ElementType;
  /** All boxes are percent of the slide: 0 to 100. */
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  font?: FontId;
  /** Points at the slide width. 1 pt is 1/72 inch. */
  size?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  align?: HAlign;
  valign?: VAlign;
  lineHeight?: number;
  /** Shape fill, or a highlight behind text. */
  fill?: string;
  borderColor?: string;
  borderWidth?: number;
  radius?: number;
  src?: string;
  fit?: ImageFit;
  opacity?: number;
  /** Each line of a text box gets a bullet. */
  bullets?: boolean;
  /** Simple HTML for an HTML block. It is parsed, never injected. */
  html?: string;
  /** Table cells. The first row is the header row. */
  rows?: string[][];
  /** Header row fill, or the theme accent when empty. */
  headerFill?: string;
  /** Shade every other body row. */
  stripe?: boolean;
};

export type Slide = {
  id: string;
  layout: LayoutId;
  /** Empty means the theme background. */
  background: string;
  backgroundImage: string;
  transition: Transition;
  notes: string;
  elements: SlideElement[];
  /** HTML that was drawn into coverImage. */
  coverHtml?: string;
  /** A rendered HTML page, drawn as the slide background. */
  coverImage?: string;
};

export type Deck = {
  title: string;
  theme: ThemeId;
  slides: Slide[];
};

export type LayoutId =
  | "title"
  | "titleBody"
  | "section"
  | "twoColumn"
  | "imageRight"
  | "bigNumber"
  | "blank";

export const LAYOUTS: { id: LayoutId; label: string; hint: string }[] = [
  { id: "title", label: "Title slide", hint: "Big title with a subtitle and an accent bar." },
  { id: "titleBody", label: "Title and text", hint: "A heading with a block of body text." },
  { id: "section", label: "Section break", hint: "One centred line to open a new part." },
  { id: "twoColumn", label: "Two columns", hint: "A heading and two text columns to compare." },
  { id: "imageRight", label: "Image on the right", hint: "Text on the left, a picture on the right." },
  { id: "bigNumber", label: "Big number", hint: "One large figure with a caption." },
  { id: "blank", label: "Blank", hint: "An empty slide. Add your own boxes." },
];

const HEX = /^#[0-9a-f]{6}$/i;

export function isColour(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

let counter = 0;

export function newId(prefix = "el"): string {
  const uuid = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID;
  if (typeof uuid === "function") return `${prefix}-${uuid.call(globalThis.crypto).slice(0, 8)}`;
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

export function textElement(text: string, theme: Theme, patch: Partial<SlideElement> = {}): SlideElement {
  return {
    id: newId(),
    type: "text",
    x: 8,
    y: 8,
    w: 84,
    h: 14,
    text,
    font: theme.body,
    size: 20,
    color: theme.ink,
    align: "left",
    valign: "top",
    lineHeight: 1.3,
    ...patch,
  };
}

export function shapeElement(theme: Theme, patch: Partial<SlideElement> = {}): SlideElement {
  return {
    id: newId(),
    type: "shape",
    x: 10,
    y: 40,
    w: 20,
    h: 10,
    fill: theme.accent,
    borderColor: "",
    borderWidth: 0,
    radius: 8,
    ...patch,
  };
}

export function defaultRows(): string[][] {
  return [
    ["Item", "Owner", "Status"],
    ["First row", "Team", "On track"],
    ["Second row", "Team", "At risk"],
  ];
}

/** A readable text colour for a filled cell or bar. */
export function readableText(colour: string, dark = "#0f172a", light = "#ffffff"): string {
  if (!isColour(colour)) return dark;
  const r = parseInt(colour.slice(1, 3), 16);
  const g = parseInt(colour.slice(3, 5), 16);
  const b = parseInt(colour.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? dark : light;
}

export function htmlElement(theme: Theme, patch: Partial<SlideElement> = {}): SlideElement {
  return {
    id: newId(),
    type: "html",
    x: 8,
    y: 26,
    w: 84,
    h: 40,
    html:
      "<h2>A heading in HTML</h2>\n<p>Write <strong>bold</strong>, <em>italic</em> and <u>underlined</u> words.</p>\n<ul><li>First point</li><li>Second point</li></ul>\n<p><a href=\"https://example.com\">A real link</a></p>",
    font: theme.body,
    size: 16,
    color: theme.ink,
    align: "left",
    valign: "top",
    lineHeight: 1.3,
    ...patch,
  };
}

export function tableElement(theme: Theme, patch: Partial<SlideElement> = {}): SlideElement {
  return {
    id: newId(),
    type: "table",
    x: 8,
    y: 28,
    w: 84,
    h: 48,
    rows: defaultRows(),
    font: theme.body,
    size: 14,
    color: theme.ink,
    align: "left",
    headerFill: theme.accent,
    stripe: true,
    ...patch,
  };
}

export function imageElement(patch: Partial<SlideElement> = {}): SlideElement {
  return {
    id: newId(),
    type: "image",
    x: 55,
    y: 20,
    w: 38,
    h: 56,
    src: "",
    fit: "contain",
    ...patch,
  };
}

/** The boxes a layout puts on a fresh slide. */
export function layoutElements(layout: LayoutId, theme: Theme, deckTitle: string): SlideElement[] {
  switch (layout) {
    case "title":
      return [
        shapeElement(theme, { x: 8, y: 30, w: 9, h: 1.1, radius: 6 }),
        textElement(deckTitle || "Your presentation", theme, {
          x: 8,
          y: 35,
          w: 78,
          h: 20,
          size: 44,
          bold: true,
          font: theme.heading,
          lineHeight: 1.1,
        }),
        textElement("Add a subtitle that says who this is for", theme, {
          x: 8,
          y: 57,
          w: 66,
          h: 10,
          size: 18,
          color: theme.muted,
        }),
      ];
    case "section":
      return [
        textElement("Section", theme, {
          x: 10,
          y: 40,
          w: 80,
          h: 12,
          size: 40,
          bold: true,
          align: "center",
          font: theme.heading,
        }),
        textElement("One line about this part", theme, {
          x: 10,
          y: 54,
          w: 80,
          h: 8,
          size: 17,
          align: "center",
          color: theme.muted,
        }),
        shapeElement(theme, { x: 46, y: 66, w: 8, h: 0.7, radius: 6 }),
      ];
    case "twoColumn":
      return [
        textElement("Two things to compare", theme, {
          x: 7,
          y: 8,
          w: 86,
          h: 12,
          size: 32,
          bold: true,
          font: theme.heading,
        }),
        textElement("First column\nWrite two or three lines here.", theme, { x: 7, y: 25, w: 42, h: 52 }),
        textElement("Second column\nWrite two or three lines here.", theme, { x: 51, y: 25, w: 42, h: 52 }),
      ];
    case "imageRight":
      return [
        textElement("Show a picture", theme, {
          x: 7,
          y: 12,
          w: 44,
          h: 14,
          size: 32,
          bold: true,
          font: theme.heading,
        }),
        textElement("Explain what the picture shows and why it matters.", theme, {
          x: 7,
          y: 30,
          w: 44,
          h: 40,
          size: 18,
        }),
        imageElement({ x: 55, y: 12, w: 38, h: 70 }),
      ];
    case "bigNumber":
      return [
        textElement("92%", theme, {
          x: 8,
          y: 22,
          w: 50,
          h: 30,
          size: 96,
          bold: true,
          font: theme.heading,
          color: theme.accent,
          lineHeight: 1,
        }),
        textElement("Say what the number measures", theme, {
          x: 8,
          y: 56,
          w: 50,
          h: 14,
          size: 20,
          color: theme.muted,
        }),
      ];
    case "blank":
      return [];
    case "titleBody":
    default:
      return [
        textElement("A clear heading", theme, {
          x: 7,
          y: 8,
          w: 86,
          h: 14,
          size: 32,
          bold: true,
          font: theme.heading,
        }),
        textElement(
          "Put the main point first.\nThen add the detail that supports it.\nKeep each line short.",
          theme,
          { x: 7, y: 26, w: 78, h: 58 }
        ),
      ];
  }
}

export function newSlide(layout: LayoutId, theme: Theme, deckTitle: string): Slide {
  return {
    id: newId("slide"),
    layout,
    background: "",
    backgroundImage: "",
    transition: "fade",
    notes: "",
    elements: layoutElements(layout, theme, deckTitle),
  };
}

export function newDeck(title = "Untitled deck"): Deck {
  const theme = THEMES[0];
  const slides = [
    newSlide("title", theme, title),
    newSlide("titleBody", theme, title),
    newSlide("section", theme, title),
  ];
  slides[1].elements[0].text = "What this deck covers";
  slides[1].elements[1].text =
    "Three short points work better than ten long ones.\nA slide should carry one idea.\nSpeaker notes hold the rest.";
  slides[2].elements[0].text = "Part one";
  slides[2].elements[1].text = "The first thing to explain";
  return { title, theme: theme.id, slides };
}

const MAX_SLIDES = 120;
const MAX_ELEMENTS = 80;
const MAX_TEXT = 8000;

function num(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return round2(clamp(parsed, min, max));
}

function str(value: unknown, fallback = "", max = MAX_TEXT): string {
  return typeof value === "string" ? value.slice(0, max) : fallback;
}

function bool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T) : fallback;
}

function sanitizeRows(value: unknown): string[][] {
  if (!Array.isArray(value)) return defaultRows();
  const rows = value.slice(0, 12).map((row) => {
    if (!Array.isArray(row)) return [""];
    return row.slice(0, 8).map((cell) => str(cell, "", 300));
  });
  if (!rows.length) return defaultRows();
  const width = Math.max(1, ...rows.map((row) => row.length));
  return rows.map((row) => [...row, ...Array<string>(width - row.length).fill("")]);
}

function sanitizeElement(raw: unknown, theme: Theme): SlideElement | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  const type = oneOf<ElementType>(source.type, ["text", "shape", "image", "table", "html"], "text");
  const element: SlideElement = {
    id: str(source.id, newId(), 80) || newId(),
    type,
    x: num(source.x, 8, 0, 100),
    y: num(source.y, 8, 0, 100),
    w: num(source.w, 40, 1, 100),
    h: num(source.h, 12, 0.5, 100),
    opacity: num(source.opacity ?? 1, 1, 0.05, 1),
  };
  if (element.x + element.w > 100) element.w = round2(100 - element.x);
  if (element.y + element.h > 100) element.h = round2(100 - element.y);

  if (type === "text") {
    element.text = str(source.text, "", MAX_TEXT);
    element.font = oneOf<FontId>(source.font, FONTS.map((font) => font.id), theme.body);
    element.size = num(source.size, 20, 6, 200);
    element.bold = bool(source.bold);
    element.italic = bool(source.italic);
    element.underline = bool(source.underline);
    element.color = isColour(source.color) ? source.color : theme.ink;
    element.align = oneOf<HAlign>(source.align, ["left", "center", "right"], "left");
    element.valign = oneOf<VAlign>(source.valign, ["top", "middle", "bottom"], "top");
    element.lineHeight = num(source.lineHeight ?? 1.3, 1.3, 0.8, 3);
    element.bullets = bool(source.bullets);
    if (isColour(source.fill) && source.fill !== theme.bg) element.fill = source.fill;
  }

  if (type === "html") {
    element.html = str(source.html, "", 4000);
    element.font = oneOf<FontId>(source.font, FONTS.map((font) => font.id), theme.body);
    element.size = num(source.size, 16, 6, 96);
    element.color = isColour(source.color) ? source.color : theme.ink;
    element.align = oneOf<HAlign>(source.align, ["left", "center", "right"], "left");
    element.valign = oneOf<VAlign>(source.valign, ["top", "middle", "bottom"], "top");
    element.lineHeight = num(source.lineHeight ?? 1.3, 1.3, 0.8, 3);
    if (isColour(source.fill) && source.fill !== theme.bg) element.fill = source.fill;
  }

  if (type === "table") {
    element.rows = sanitizeRows(source.rows);
    element.font = oneOf<FontId>(source.font, FONTS.map((font) => font.id), theme.body);
    element.size = num(source.size, 14, 6, 72);
    element.color = isColour(source.color) ? source.color : theme.ink;
    element.align = oneOf<HAlign>(source.align, ["left", "center", "right"], "left");
    element.headerFill = isColour(source.headerFill) ? source.headerFill : theme.accent;
    element.stripe = bool(source.stripe, true);
    element.borderColor = isColour(source.borderColor) ? source.borderColor : theme.muted;
  }

  if (type === "shape") {
    element.fill = isColour(source.fill) ? source.fill : theme.accent;
    element.borderColor = isColour(source.borderColor) ? source.borderColor : "";
    element.borderWidth = num(source.borderWidth ?? 0, 0, 0, 24);
    element.radius = num(source.radius ?? 0, 0, 0, 200);
  }

  if (type === "image") {
    element.src = str(source.src, "", 8_000_000);
    element.fit = oneOf<ImageFit>(source.fit, ["contain", "cover"], "contain");
  }

  return element;
}

function sanitizeSlide(raw: unknown, theme: Theme): Slide | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  const elements = Array.isArray(source.elements)
    ? source.elements.slice(0, MAX_ELEMENTS).flatMap((item) => {
        const element = sanitizeElement(item, theme);
        return element ? [element] : [];
      })
    : [];

  return {
    id: str(source.id, newId("slide"), 80) || newId("slide"),
    layout: oneOf<LayoutId>(source.layout, LAYOUTS.map((layout) => layout.id), "blank"),
    background: isColour(source.background) ? source.background : "",
    backgroundImage: str(source.backgroundImage, "", 8_000_000),
    coverHtml: str(source.coverHtml, "", 20_000),
    coverImage:
      typeof source.coverImage === "string" &&
      /^data:image\/(png|jpe?g);base64,/i.test(source.coverImage)
        ? source.coverImage.slice(0, 8_000_000)
        : "",
    transition: oneOf<Transition>(source.transition, ["none", "fade", "push", "wipe"], "fade"),
    notes: str(source.notes, ""),
    elements,
  };
}

/** Reads a deck from stored JSON. Returns null when the shape is wrong. */
export function sanitizeDeck(raw: unknown): Deck | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  if (!Array.isArray(source.slides)) return null;
  const theme = themeById(typeof source.theme === "string" ? source.theme : undefined);
  const slides = source.slides
    .slice(0, MAX_SLIDES)
    .flatMap((item) => {
      const slide = sanitizeSlide(item, theme);
      return slide ? [slide] : [];
    });
  if (!slides.length) return null;
  return {
    title: str(source.title, "Untitled deck", 160) || "Untitled deck",
    theme: theme.id,
    slides,
  };
}

/**
 * Swaps the old palette for the new one across the deck, so a theme change
 * recolours the slides instead of leaving clashing boxes behind.
 */
export function recolourDeck(deck: Deck, nextThemeId: ThemeId): Deck {
  const from = themeById(deck.theme);
  const to = themeById(nextThemeId);
  if (from.id === to.id) return deck;
  const map = new Map<string, string>([
    [from.bg.toLowerCase(), to.bg],
    [from.ink.toLowerCase(), to.ink],
    [from.muted.toLowerCase(), to.muted],
    [from.accent.toLowerCase(), to.accent],
    [from.surface.toLowerCase(), to.surface],
  ]);
  const swap = (colour: string | undefined): string | undefined =>
    colour ? (map.get(colour.toLowerCase()) ?? colour) : colour;

  return {
    ...deck,
    theme: to.id,
    slides: deck.slides.map((slide) => ({
      ...slide,
      background: swap(slide.background) ?? "",
      elements: slide.elements.map((element) => ({
        ...element,
        color: swap(element.color),
        fill: swap(element.fill),
        borderColor: swap(element.borderColor),
      })),
    })),
  };
}
