import { pageSizeFor } from "../word-search/layout";
import type { DesignSpec } from "../word-search/types";
import { cardOps } from "./layout";
import { parseCardLines } from "./sheet";
import type { CardFace, CardOp, CardRect, CardSheet } from "./types";

const GUTTER = 0.14;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export type SignPiece = "tentPlaceCard" | "escortCard" | "tableNumber" | "welcomeSign";

export const SIGN_PIECES: { id: SignPiece; label: string }[] = [
  { id: "tentPlaceCard", label: "Tented place card" },
  { id: "escortCard", label: "Flat escort card" },
  { id: "tableNumber", label: "Tented table number" },
  { id: "welcomeSign", label: "Welcome sign" },
];

export type SignSizeId = "18x24" | "24x36" | "16x20" | "a2" | "a1" | "letter";

export const SIGN_SIZES: { id: SignSizeId; label: string; short: string; w: number; h: number }[] = [
  { id: "18x24", label: '18" × 24" poster', short: '18" × 24"', w: 18, h: 24 },
  { id: "24x36", label: '24" × 36" poster', short: '24" × 36"', w: 24, h: 36 },
  { id: "16x20", label: '16" × 20" poster', short: '16" × 20"', w: 16, h: 20 },
  { id: "a2", label: "A2 (420 × 594 mm)", short: "A2", w: 16.54, h: 23.39 },
  { id: "a1", label: "A1 (594 × 841 mm)", short: "A1", w: 23.39, h: 33.11 },
  { id: "letter", label: 'Letter (8.5" × 11")', short: "Letter", w: 8.5, h: 11 },
];

export function signSizeFor(id: string) {
  return SIGN_SIZES.find((size) => size.id === id) ?? SIGN_SIZES[0]!;
}

/** Open panel of a folded place card tent; the flat sheet is 3.5" × 4". */
export const PLACE_PANEL = { w: 3.5, h: 2 };
/** Flat escort card. */
export const ESCORT_CARD = { w: 3.5, h: 2 };
/** Open panel of a folded table number tent; the flat sheet is 4" × 5". */
export const NUMBER_PANEL = { w: 4, h: 2.5 };

export type SignInput = {
  piece: SignPiece;
  /** Guest lines for place and escort cards: “Name | Table 4”. */
  guests: string;
  tableFrom: number;
  tableTo: number;
  signHeading: string;
  signNames: string;
  signDate: string;
  signDetails: string;
  signSize: SignSizeId;
  design: DesignSpec;
  cutMarks: boolean;
};

export type SignBuild = {
  error: string;
  piece: SignPiece;
  pages: CardSheet[];
  stats: { label: string; value: string | number }[];
  note: string;
  count: number;
  perPage: number;
};

/** Splits each guest line into a name and an optional table note after “|”. */
export function parseGuestLines(value: string, limit = 300): { name: string; table: string }[] {
  return parseCardLines(value, limit)
    .map((line) => {
      const [name, ...rest] = line.split("|");
      return { name: (name ?? "").trim(), table: rest.join("|").trim() };
    })
    .filter((entry) => entry.name);
}

type Grid = {
  pageW: number;
  pageH: number;
  margin: number;
  cols: number;
  rows: number;
  perPage: number;
  originX: number;
  originY: number;
  w: number;
  h: number;
  scale: number;
};

function gridFor(cardW: number, cardH: number, design: DesignSpec): Grid {
  const { width: pageW, height: pageH } = pageSizeFor(design);
  const margin = clamp(Math.min(pageW, pageH) * 0.045, 0.3, 0.55);
  const contentW = pageW - margin * 2;
  const contentH = pageH - margin * 2;
  const scale = Math.min(1, contentW / cardW, contentH / cardH);
  const w = cardW * scale;
  const h = cardH * scale;
  const cols = Math.max(1, Math.floor((contentW + GUTTER) / (w + GUTTER)));
  const rows = Math.max(1, Math.floor((contentH + GUTTER) / (h + GUTTER)));
  const gridW = cols * w + (cols - 1) * GUTTER;
  const gridH = rows * h + (rows - 1) * GUTTER;
  return {
    pageW,
    pageH,
    margin,
    cols,
    rows,
    perPage: Math.max(1, cols * rows),
    originX: (pageW - gridW) / 2,
    originY: (pageH - gridH) / 2,
    w,
    h,
    scale,
  };
}

function cutMarksFor(rect: CardRect, ops: CardOp[]) {
  const length = 0.07;
  const gap = 0.03;
  const corners: [number, number, number, number][] = [
    [rect.x, rect.y, -1, -1],
    [rect.x + rect.w, rect.y, 1, -1],
    [rect.x, rect.y + rect.h, -1, 1],
    [rect.x + rect.w, rect.y + rect.h, 1, 1],
  ];
  corners.forEach(([x, y, dx, dy]) => {
    ops.push({ kind: "line", x1: x + dx * gap, y1: y, x2: x + dx * (gap + length), y2: y, tone: "line", width: 0.005, dash: [0.03, 0.02] });
    ops.push({ kind: "line", x1: x, y1: y + dy * gap, x2: x, y2: y + dy * (gap + length), tone: "line", width: 0.005, dash: [0.03, 0.02] });
  });
}

function sheetFooterBits(design: DesignSpec, pageW: number, pageH: number, margin: number, pageNumber: number, pageCount: number, ops: CardOp[], note: string) {
  if (note) {
    ops.push({ kind: "text", x: pageW / 2, y: pageH - margin * 0.5, text: note, size: 0.062, align: "center", tone: "soft" });
  }
  if (design.pageNumbers) {
    ops.push({ kind: "text", x: pageW - margin, y: pageH - margin * 0.35, text: `${pageNumber} / ${pageCount}`, size: 0.065, align: "right", tone: "soft" });
  }
}

/** Turns ops upside down around a point, so the back of a folded tent reads upright. */
function rotateOps180(ops: CardOp[], cx: number, cy: number): CardOp[] {
  return ops.map((op) => {
    if (op.kind === "text") return { ...op, x: 2 * cx - op.x, y: 2 * cy - op.y, rotate: (op.rotate ?? 0) + 180 };
    if (op.kind === "rect") return { ...op, x: 2 * cx - (op.x + op.w), y: 2 * cy - (op.y + op.h) };
    if (op.kind === "line") return { ...op, x1: 2 * cx - op.x1, y1: 2 * cy - op.y1, x2: 2 * cx - op.x2, y2: 2 * cy - op.y2 };
    if (op.kind === "circle") return { ...op, cx: 2 * cx - op.cx, cy: 2 * cy - op.cy };
    if (op.kind === "polygon") {
      return { ...op, points: op.points.map(([x, y]) => [2 * cx - x, 2 * cy - y] as [number, number]) };
    }
    return op;
  });
}

/** Lays folded tents on pages: the front panel upright below, the back panel upside down above. */
function buildTentPages(
  faces: CardFace[],
  panelW: number,
  panelH: number,
  design: DesignSpec,
  cutMarks: boolean,
  note: string
): { pages: CardSheet[]; perPage: number } {
  const grid = gridFor(panelW, panelH * 2, design);
  const { pageW, pageH, margin, cols, perPage, originX, originY, w, h, scale } = grid;
  const half = h / 2;
  const pageCount = Math.max(1, Math.ceil(faces.length / perPage));
  const pages: CardSheet[] = [];
  for (let page = 0; page < pageCount; page += 1) {
    const slice = faces.slice(page * perPage, page * perPage + perPage);
    const ops: CardOp[] = [];
    const cards: CardRect[] = [];
    slice.forEach((face, slot) => {
      const column = slot % cols;
      const row = Math.floor(slot / cols);
      const x = originX + column * (w + GUTTER);
      const y = originY + row * (h + GUTTER);
      const tile = { x, y, w, h };
      cards.push(tile);
      const lower = { x, y: y + half, w, h: half };
      const upper = { x, y, w, h: half };
      ops.push(...cardOps(face, lower, design, scale));
      ops.push(...rotateOps180(cardOps(face, upper, design, scale), x + w / 2, y + half / 2));
      // Dashed fold line between the two panels.
      ops.push({ kind: "line", x1: x, y1: y + half, x2: x + w, y2: y + half, tone: "line", width: 0.006, dash: [0.07, 0.05] });
      if (cutMarks) cutMarksFor(tile, ops);
    });
    sheetFooterBits(design, pageW, pageH, margin, page + 1, pageCount, ops, note);
    pages.push({ kind: "fronts", pageW, pageH, margin, cards, ops, pageNumber: page + 1, pageCount });
  }
  return { pages, perPage };
}

/** Lays flat cards on pages. */
function buildFlatPages(
  faces: CardFace[],
  cardW: number,
  cardH: number,
  design: DesignSpec,
  cutMarks: boolean,
  note: string
): { pages: CardSheet[]; perPage: number } {
  const grid = gridFor(cardW, cardH, design);
  const { pageW, pageH, margin, cols, perPage, originX, originY, w, h, scale } = grid;
  const pageCount = Math.max(1, Math.ceil(faces.length / perPage));
  const pages: CardSheet[] = [];
  for (let page = 0; page < pageCount; page += 1) {
    const slice = faces.slice(page * perPage, page * perPage + perPage);
    const ops: CardOp[] = [];
    const cards: CardRect[] = [];
    slice.forEach((face, slot) => {
      const column = slot % cols;
      const row = Math.floor(slot / cols);
      const rect = { x: originX + column * (w + GUTTER), y: originY + row * (h + GUTTER), w, h };
      cards.push(rect);
      ops.push(...cardOps(face, rect, design, scale));
      if (cutMarks) cutMarksFor(rect, ops);
    });
    sheetFooterBits(design, pageW, pageH, margin, page + 1, pageCount, ops, note);
    pages.push({ kind: "fronts", pageW, pageH, margin, cards, ops, pageNumber: page + 1, pageCount });
  }
  return { pages, perPage };
}

/** Builds the print sheets for one piece: place cards, escort cards, table numbers or a welcome sign. */
export function buildWeddingSigns(input: SignInput): SignBuild {
  const piece = input.piece;
  const design = input.design;
  const empty: SignBuild = { error: "", piece, pages: [], stats: [], note: "", count: 0, perPage: 0 };

  if (piece === "tentPlaceCard" || piece === "escortCard") {
    const guests = parseGuestLines(input.guests);
    if (!guests.length) return { ...empty, error: "Add at least one name, one name on each line." };
    const faces: CardFace[] = guests.map((guest) => ({
      style: "tentName",
      title: guest.name,
      subtitle: guest.table || undefined,
    }));
    const isTent = piece === "tentPlaceCard";
    const footerNote = isTent
      ? "Cut on the guides. Fold on the dashed line so the name faces out on both sides."
      : "Cut on the guides.";
    const built = isTent
      ? buildTentPages(faces, PLACE_PANEL.w, PLACE_PANEL.h, design, input.cutMarks, footerNote)
      : buildFlatPages(faces, ESCORT_CARD.w, ESCORT_CARD.h, design, input.cutMarks, footerNote);
    const formNote = isTent
      ? 'Each card prints as one folded tent, 3.5" × 2" when folded, with the name on both sides. Print single-sided at 100% scale.'
      : 'Each card prints flat at 3.5" × 2". Print single-sided at 100% scale.';
    return {
      ...empty,
      pages: built.pages,
      count: faces.length,
      perPage: built.perPage,
      stats: [
        { label: isTent ? "Place cards" : "Escort cards", value: faces.length },
        { label: "Sheets", value: built.pages.length },
        { label: "Per sheet", value: built.perPage },
      ],
      note: `${formNote} This paper fits ${built.perPage} per sheet.`,
    };
  }

  if (piece === "tableNumber") {
    if (!Number.isFinite(input.tableFrom) || !Number.isFinite(input.tableTo)) {
      return { ...empty, error: "Enter the first and last table numbers." };
    }
    const from = Math.round(input.tableFrom);
    const to = Math.round(input.tableTo);
    if (from < 1 || to > 200) return { ...empty, error: "Enter table numbers from 1 to 200." };
    if (to < from) return { ...empty, error: "The last table number must be the same or higher than the first." };
    const faces: CardFace[] = [];
    for (let n = from; n <= to; n += 1) faces.push({ style: "tentNumber", eyebrow: "Table", title: String(n) });
    const footerNote = "Cut on the guides. Fold on the dashed line so the number faces out on both sides.";
    const built = buildTentPages(faces, NUMBER_PANEL.w, NUMBER_PANEL.h, design, input.cutMarks, footerNote);
    return {
      ...empty,
      pages: built.pages,
      count: faces.length,
      perPage: built.perPage,
      stats: [
        { label: "Table numbers", value: faces.length },
        { label: "Sheets", value: built.pages.length },
        { label: "Per sheet", value: built.perPage },
      ],
      note: `Each number prints as one folded tent, 4" × 2.5" when folded, with the number on both sides. This paper fits ${built.perPage} per sheet. Print single-sided at 100% scale.`,
    };
  }

  const heading = input.signHeading.trim();
  const names = input.signNames.trim();
  if (!heading && !names) return { ...empty, error: "Add a heading or names for the sign." };
  const size = signSizeFor(input.signSize);
  const dateLines = parseCardLines(input.signDate, 3);
  const details = parseCardLines(input.signDetails, 6);
  const face: CardFace = {
    style: "sign",
    title: heading || names,
    subtitle: heading ? names || undefined : undefined,
    headline: dateLines.join("\n"),
    details,
  };
  const ops = cardOps(face, { x: 0, y: 0, w: size.w, h: size.h }, design, 1);
  const page: CardSheet = {
    kind: "fronts",
    pageW: size.w,
    pageH: size.h,
    margin: 0,
    cards: [{ x: 0, y: 0, w: size.w, h: size.h }],
    ops,
    pageNumber: 1,
    pageCount: 1,
  };
  return {
    ...empty,
    pages: [page],
    count: 1,
    perPage: 1,
    stats: [
      { label: "Sign size", value: size.short },
      { label: "Pages", value: 1 },
    ],
    note: `One sign on one page at ${size.short}, printed across the whole page. Print at 100% scale, or send the PDF to a print shop.`,
  };
}
