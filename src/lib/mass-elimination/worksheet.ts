import type { MassPageElement } from "./types";

/** Trim sizes a worksheet can print at, in inches. */
export const WORKSHEET_SIZES = {
  letter: { label: "Letter", detail: "8.5 x 11 in", width: 8.5, height: 11 },
  "8x10": { label: "8 x 10", detail: "8 x 10 in", width: 8, height: 10 },
  "7x10": { label: "7 x 10", detail: "7 x 10 in", width: 7, height: 10 },
  "6x9": { label: "6 x 9", detail: "6 x 9 in", width: 6, height: 9 },
  "5.5x8.5": { label: "5.5 x 8.5", detail: "5.5 x 8.5 in", width: 5.5, height: 8.5 },
  a4: { label: "A4", detail: "210 x 297 mm", width: 210 / 25.4, height: 297 / 25.4 },
} as const;

export type WorksheetPageSize = keyof typeof WORKSHEET_SIZES;

export type MarginInsets = { top: number; bottom: number; left: number; right: number };

/** Amazon KDP paperbacks start at 24 pages. */
export const AMAZON_MIN_PAGES = 24;
/** Amazon KDP margin for a paperback without bleed. */
export const AMAZON_OUTSIDE_INCHES = 0.25;
export const AMAZON_TOP_INCHES = 0.25;
export const AMAZON_BOTTOM_INCHES = 0.25;

/** The inside margin grows with the page count. */
const AMAZON_GUTTER_INCHES = [
  { maxPages: 150, inches: 0.375 },
  { maxPages: 300, inches: 0.5 },
  { maxPages: 500, inches: 0.625 },
  { maxPages: 700, inches: 0.75 },
  { maxPages: Number.POSITIVE_INFINITY, inches: 0.875 },
];

export function amazonGutterInches(pageCount: number) {
  const band = AMAZON_GUTTER_INCHES.find((item) => pageCount <= item.maxPages);
  return band ? band.inches : 0.375;
}

/** Margin lines in percent of the page. A right page puts the gutter on the left edge. */
export function marginInsetsFor(
  pageIndex: number,
  pageCount: number,
  size: { width: number; height: number },
  firstPageRecto = true
): MarginInsets {
  const gutter = amazonGutterInches(Math.max(AMAZON_MIN_PAGES, pageCount));
  const recto = firstPageRecto ? pageIndex % 2 === 0 : pageIndex % 2 === 1;
  const percent = (inches: number, total: number) => (inches / total) * 100;
  return {
    top: percent(AMAZON_TOP_INCHES, size.height),
    bottom: percent(AMAZON_BOTTOM_INCHES, size.height),
    left: percent(recto ? gutter : AMAZON_OUTSIDE_INCHES, size.width),
    right: percent(recto ? AMAZON_OUTSIDE_INCHES : gutter, size.width),
  };
}

/** Items that touch or pass a margin line. */
export function outsideMargins(elements: MassPageElement[], insets: MarginInsets) {
  return elements.filter(
    (element) =>
      element.x < insets.left - 0.01 ||
      element.y < insets.top - 0.01 ||
      element.x + element.w > 100 - insets.right + 0.01 ||
      element.y + element.h > 100 - insets.bottom + 0.01
  );
}

export const BLEED_INCHES = 0.125;

export type BleedGeometry = {
  width: number;
  height: number;
  /** Left edge of the trim area on the bleed page. */
  offsetX: number;
  /** Top edge of the trim area on the bleed page. */
  offsetY: number;
};

/** The printed page with bleed: trim plus 0.125 in on three edges. */
export function bleedPageGeometry(
  size: { width: number; height: number },
  recto: boolean
): BleedGeometry {
  return {
    width: size.width + BLEED_INCHES,
    height: size.height + BLEED_INCHES * 2,
    offsetX: recto ? 0 : BLEED_INCHES,
    offsetY: BLEED_INCHES,
  };
}

/**
 * Place the page items on the bleed page, in percent of that larger page.
 * A box or image on the page edge runs on into the bleed, as it does in the PDF.
 */
export function elementsOnBleedPage(
  elements: MassPageElement[],
  size: { width: number; height: number },
  recto: boolean
): MassPageElement[] {
  const geo = bleedPageGeometry(size, recto);
  const spanX = BLEED_INCHES / geo.width;
  const spanY = BLEED_INCHES / geo.height;
  return elements.map((element) => {
    let x = ((geo.offsetX + (element.x / 100) * size.width) / geo.width) * 100;
    let y = ((geo.offsetY + (element.y / 100) * size.height) / geo.height) * 100;
    let w = ((element.w / 100) * size.width / geo.width) * 100;
    let h = ((element.h / 100) * size.height / geo.height) * 100;
    if (element.type === "box" || element.type === "image") {
      if (element.x <= 0.01) {
        x -= spanX * 100;
        w += spanX * 100;
      }
      if (element.x + element.w >= 99.99) w += spanX * 100;
      if (element.y <= 0.01) {
        y -= spanY * 100;
        h += spanY * 100;
      }
      if (element.y + element.h >= 99.99) h += spanY * 100;
    }
    return { ...element, x, y, w, h };
  });
}

/** The trim area in percent of the bleed page, for the cut line. */
export function trimBoxOnBleedPage(size: { width: number; height: number }, recto: boolean) {
  const geo = bleedPageGeometry(size, recto);
  return {
    left: (geo.offsetX / geo.width) * 100,
    top: (geo.offsetY / geo.height) * 100,
    width: (size.width / geo.width) * 100,
    height: (size.height / geo.height) * 100,
  };
}

export type WorksheetSheet = {
  id: string;
  elements: MassPageElement[];
  background: string;
};

export function newSheet(): WorksheetSheet {
  return { id: crypto.randomUUID(), elements: [], background: "" };
}

export function blankSheets(count: number): WorksheetSheet[] {
  return Array.from({ length: Math.max(0, count) }, () => newSheet());
}

/** Every page of a worksheet, kept in the browser for later use. */
export type SavedWorksheetTemplate = {
  id: string;
  name: string;
  pageSize: WorksheetPageSize;
  bleed: boolean;
  pages: { elements: MassPageElement[]; background: string }[];
};

export const WORKSHEET_TEMPLATE_KEY = "trytools:worksheet-templates:v1";

const ELEMENT_TYPES = ["text", "box", "line", "image", "names"];

function pageSizeOf(value: unknown): WorksheetPageSize {
  return typeof value === "string" && value in WORKSHEET_SIZES
    ? (value as WorksheetPageSize)
    : "letter";
}

function parsePages(value: unknown): { elements: MassPageElement[]; background: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((page) => {
    if (!page || typeof page !== "object") return [];
    const entry = page as { elements?: unknown; background?: unknown };
    if (!Array.isArray(entry.elements)) return [];
    const elements = entry.elements.filter(
      (element): element is MassPageElement =>
        Boolean(element) &&
        typeof element === "object" &&
        ELEMENT_TYPES.includes(String((element as { type?: unknown }).type))
    );
    return [
      {
        elements,
        background: typeof entry.background === "string" ? entry.background : "",
      },
    ];
  });
}

/** Keep only well-formed worksheets from browser storage. */
export function parseWorksheetTemplates(parsed: unknown): SavedWorksheetTemplate[] {
  if (!Array.isArray(parsed)) return [];
  return parsed
    .flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const record = item as {
        id?: unknown;
        name?: unknown;
        pageSize?: unknown;
        bleed?: unknown;
        pages?: unknown;
      };
      if (typeof record.name !== "string") return [];
      const pages = parsePages(record.pages);
      if (pages.length === 0) return [];
      return [
        {
          id: String(record.id ?? crypto.randomUUID()),
          name: record.name.trim().slice(0, 40) || "My worksheet",
          pageSize: pageSizeOf(record.pageSize),
          bleed: record.bleed === true,
          pages: pages.slice(0, 200),
        },
      ];
    })
    .slice(0, 20);
}

export function readWorksheetTemplates(): SavedWorksheetTemplate[] {
  try {
    const raw = window.localStorage.getItem(WORKSHEET_TEMPLATE_KEY);
    if (!raw) return [];
    return parseWorksheetTemplates(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeWorksheetTemplates(templates: SavedWorksheetTemplate[]) {
  try {
    window.localStorage.setItem(WORKSHEET_TEMPLATE_KEY, JSON.stringify(templates));
  } catch {
    // A full or blocked storage must not stop the tool.
  }
}

/** The worksheet in progress, so a reload does not lose it. */
export type WorksheetDraft = {
  name: string;
  pageSize: WorksheetPageSize;
  bleed: boolean;
  firstPageRecto: boolean;
  pageNumbers: boolean;
  footer: string;
  pages: { elements: MassPageElement[]; background: string }[];
  savedAt: number;
};

export const WORKSHEET_DRAFT_KEY = "trytools:worksheet-draft:v1";

export function readWorksheetDraft(): WorksheetDraft | null {
  try {
    const raw = window.localStorage.getItem(WORKSHEET_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;
    const pages = parsePages(parsed.pages);
    if (pages.length === 0) return null;
    return {
      name: typeof parsed.name === "string" ? parsed.name.slice(0, 60) : "Untitled worksheet",
      pageSize: pageSizeOf(parsed.pageSize),
      bleed: parsed.bleed === true,
      firstPageRecto: parsed.firstPageRecto !== false,
      pageNumbers: parsed.pageNumbers === true,
      footer: typeof parsed.footer === "string" ? parsed.footer.slice(0, 120) : "",
      pages: pages.slice(0, 200),
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : 0,
    };
  } catch {
    return null;
  }
}

export function writeWorksheetDraft(draft: WorksheetDraft) {
  try {
    window.localStorage.setItem(WORKSHEET_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // A full or blocked storage must not stop the tool.
  }
}

export function clearWorksheetDraft() {
  try {
    window.localStorage.removeItem(WORKSHEET_DRAFT_KEY);
  } catch {
    // Ignore a blocked storage.
  }
}

export type ImageSize = { width: number; height: number };

export type ImageQualityProblem = { page: number; dpi: number; count: number };

/** Images that print below 300 dots per inch at their placed size. */
export function imageQualityProblems(
  pages: { elements: MassPageElement[] }[],
  size: { width: number },
  imageSizes: Record<string, ImageSize>,
  minDpi = 300
): ImageQualityProblem[] {
  return pages.flatMap((page, pageIndex) => {
    const soft = page.elements.filter((element) => {
      if (element.type !== "image" || !element.src) return false;
      const natural = imageSizes[element.src];
      if (!natural || natural.width === 0) return false;
      const placedInches = (element.w / 100) * size.width;
      if (placedInches <= 0) return false;
      return natural.width / placedInches < minDpi;
    });
    if (soft.length === 0) return [];
    const worst = Math.min(
      ...soft.map((element) => {
        const natural = imageSizes[element.src!]!;
        return natural.width / ((element.w / 100) * size.width);
      })
    );
    return [{ page: pageIndex + 1, dpi: Math.round(worst), count: soft.length }];
  });
}
