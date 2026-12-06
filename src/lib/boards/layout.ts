import type { DesignSpec } from "../word-search/types";
import { pageSizeFor } from "../word-search/layout";
import { textWidthEm } from "../wordlab/fontMetrics";
import type { CardOp, CardTone } from "../cards/types";
import type { BoardSheet } from "./types";

export type Rect = { x: number; y: number; w: number; h: number };

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function boardRandom(seed: number): () => number {
  let state = (((seed >>> 0) + 0x6d2b79f5) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

export function parseLines(value: string, limit = 80): string[] {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, limit);
}

export function splitLine(line: string, parts: number): string[] {
  const values = line.split("|").map((value) => value.trim());
  while (values.length < parts) values.push("");
  return values.slice(0, parts);
}

export function cleanTitle(value: string, fallback: string): string {
  const title = String(value ?? "").trim();
  return title || fallback;
}

export function textWidth(text: string, size: number, design: DesignSpec, bold = false) {
  return textWidthEm(text, design.font, bold) * size;
}

export function wrapText(text: string, width: number, size: number, design: DesignSpec, bold = false): string[] {
  const words = String(text ?? "").split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const fits = (value: string) => textWidth(value, size, design, bold) <= width;
  const lines: string[] = [];
  let current = "";
  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;
    if (fits(candidate)) {
      current = candidate;
      return;
    }
    if (current) {
      lines.push(current);
      current = "";
    }
    if (fits(word)) {
      current = word;
      return;
    }
    let chunk = "";
    for (const character of word) {
      if (chunk && !fits(chunk + character)) {
        lines.push(chunk);
        chunk = character;
      } else {
        chunk += character;
      }
    }
    current = chunk;
  });
  if (current) lines.push(current);
  return lines;
}

export type FittedText = { size: number; lines: string[]; height: number; lineHeight: number };

export function fitParagraph(
  text: string,
  width: number,
  height: number,
  maxSize: number,
  minSize: number,
  design: DesignSpec,
  options: { bold?: boolean; lineHeight?: number; maxLines?: number } = {}
): FittedText {
  const lineHeight = options.lineHeight ?? 1.28;
  let last: FittedText = { size: minSize, lines: wrapText(text, width, minSize, design, options.bold), height: 0, lineHeight };
  for (let size = maxSize; size >= minSize; size -= 0.004) {
    let lines = wrapText(text, width, size, design, options.bold);
    if (options.maxLines) lines = lines.slice(0, options.maxLines);
    const total = lines.length * size * lineHeight;
    last = { size, lines, height: total, lineHeight };
    if (total <= height) return last;
  }
  return last;
}

export function fitLabel(text: string, width: number, maxSize: number, minSize: number, design: DesignSpec, bold = true): { size: number; lines: string[] } {
  for (let size = maxSize; size >= minSize; size -= 0.004) {
    if (textWidth(text, size, design, bold) <= width) return { size, lines: [text] };
  }
  return { size: minSize, lines: wrapText(text, width, minSize, design, bold).slice(0, 2) };
}

export function pageMargin(design: DesignSpec) {
  const { width, height } = pageSizeFor(design);
  return clamp(Math.min(width, height) * 0.05, 0.28, 0.6);
}

function borderOps(design: DesignSpec, pageW: number, pageH: number, margin: number, ops: CardOp[]) {
  if (design.border === "none") return;
  const inset = margin * 0.5;
  const stroke: CardTone = "ink";
  if (design.border === "double") {
    ops.push({ kind: "rect", x: inset, y: inset, w: pageW - inset * 2, h: pageH - inset * 2, fill: "none", stroke, width: 0.014 });
    ops.push({ kind: "rect", x: inset + 0.07, y: inset + 0.07, w: pageW - inset * 2 - 0.14, h: pageH - inset * 2 - 0.14, fill: "none", stroke, width: 0.005 });
    return;
  }
  ops.push({
    kind: "rect",
    x: inset,
    y: inset,
    w: pageW - inset * 2,
    h: pageH - inset * 2,
    fill: "none",
    stroke,
    width: design.border === "rounded" ? 0.014 : 0.008,
    rx: design.border === "rounded" ? 0.24 : 0.02,
  });
}

export type BoardPageShell = {
  page: BoardSheet;
  content: Rect;
};

/**
 * Shared page shell: border, fitted title, subtitle and a rules line, then a
 * content rectangle every board layout draws inside. Keeps every board on the
 * same print margins and heading rhythm.
 */
export function boardPage(
  design: DesignSpec,
  options: { title: string; subtitle?: string; rules?: string; eyebrow?: string }
): BoardPageShell {
  const { width, height } = pageSizeFor(design);
  const margin = pageMargin(design);
  const ops: CardOp[] = [];
  borderOps(design, width, height, margin, ops);

  const innerW = width - margin * 2;
  const textW = Math.min(innerW - 0.3, width * 0.86);
  let y = margin + 0.16;
  const centre = width / 2;

  if (options.eyebrow) {
    ops.push({ kind: "text", x: centre, y: y + 0.08, text: options.eyebrow.toUpperCase(), size: 0.075, align: "center", bold: true, tone: "accent" });
    y += 0.17;
  }

  const title = fitParagraph(options.title, textW, 0.75, 0.34, 0.15, design, { bold: true, lineHeight: 1.1 });
  title.lines.forEach((line, index) => {
    ops.push({ kind: "text", x: centre, y: y + title.size * 0.9 + index * title.size * 1.1, text: line, size: title.size, align: "center", bold: true });
  });
  y += title.height;
  if (title.lines.length === 0) y += 0.25;

  if (options.subtitle) {
    const subtitle = fitParagraph(options.subtitle, textW, 0.4, 0.1, 0.065, design, { lineHeight: 1.25 });
    subtitle.lines.slice(0, 2).forEach((line, index) => {
      ops.push({
        kind: "text",
        x: centre,
        y: y + 0.08 + subtitle.size * 0.9 + index * subtitle.size * 1.25,
        text: line,
        size: subtitle.size,
        align: "center",
        tone: "soft",
      });
    });
    y += 0.12 + subtitle.lines.length * subtitle.size * 1.25;
  }

  if (options.rules) {
    const rules = fitParagraph(options.rules, textW, 0.5, 0.085, 0.055, design, { lineHeight: 1.3, maxLines: 3 });
    rules.lines.forEach((line, index) => {
      ops.push({
        kind: "text",
        x: centre,
        y: y + 0.08 + rules.size * 0.85 + index * rules.size * 1.3,
        text: line,
        size: rules.size,
        align: "center",
        tone: "ink",
      });
    });
    y += 0.08 + rules.lines.length * rules.size * 1.3;
  }

  const contentTop = y + 0.16;
  return {
    page: { pageW: width, pageH: height, ops, title: options.title },
    content: {
      x: margin + 0.08,
      y: contentTop,
      w: width - margin * 2 - 0.16,
      h: Math.max(0.8, height - margin - 0.34 - contentTop),
    },
  };
}

/** Adds the footer/page numbers once the total page count is known. */
export function finishBoardPages(pages: BoardSheet[], design: DesignSpec): BoardSheet[] {
  pages.forEach((page, index) => {
    const margin = pageMargin(design);
    const y = page.pageH - margin * 0.52;
    if (design.footerText) {
      page.ops.push({ kind: "text", x: margin + 0.06, y, text: design.footerText, size: 0.068, tone: "soft" });
    }
    if (design.pageNumbers) {
      page.ops.push({ kind: "text", x: page.pageW - margin - 0.06, y, text: `${index + 1} / ${pages.length}`, size: 0.068, align: "right", tone: "soft" });
    }
  });
  return pages;
}

export function drawGridLines(ops: CardOp[], rect: Rect, rows: number, cols: number, width = 0.008, tone: CardTone = "ink") {
  for (let row = 0; row <= rows; row += 1) {
    const y = rect.y + (rect.h * row) / rows;
    ops.push({ kind: "line", x1: rect.x, y1: y, x2: rect.x + rect.w, y2: y, tone, width });
  }
  for (let col = 0; col <= cols; col += 1) {
    const x = rect.x + (rect.w * col) / cols;
    ops.push({ kind: "line", x1: x, y1: rect.y, x2: x, y2: rect.y + rect.h, tone, width });
  }
}

/** Centres fitted text inside a rectangle, returning the ops. */
export function cellText(
  ops: CardOp[],
  text: string,
  rect: Rect,
  design: DesignSpec,
  options: { max?: number; min?: number; bold?: boolean; tone?: CardTone; pad?: number; italic?: boolean; lineHeight?: number } = {}
) {
  const pad = options.pad ?? Math.min(0.08, rect.w * 0.1);
  const boxW = Math.max(0.1, rect.w - pad * 2);
  const boxH = Math.max(0.1, rect.h - pad * 2);
  const fitted = fitParagraph(text, boxW, boxH, options.max ?? Math.min(0.16, rect.h * 0.3), options.min ?? 0.045, design, {
    bold: options.bold,
    lineHeight: options.lineHeight ?? 1.2,
  });
  const total = fitted.lines.length * fitted.size * fitted.lineHeight;
  const start = rect.y + rect.h / 2 - total / 2 + fitted.size * 0.82;
  fitted.lines.forEach((line, index) => {
    ops.push({
      kind: "text",
      x: rect.x + rect.w / 2,
      y: start + index * fitted.size * fitted.lineHeight,
      text: line,
      size: fitted.size,
      align: "center",
      bold: options.bold,
      italic: options.italic,
      tone: options.tone ?? "ink",
    });
  });
  return fitted;
}

export function gridCell(rect: Rect, rows: number, cols: number, row: number, col: number): Rect {
  return { x: rect.x + (rect.w * col) / cols, y: rect.y + (rect.h * row) / rows, w: rect.w / cols, h: rect.h / rows };
}

export function hexPoints(cx: number, cy: number, radius: number): [number, number][] {
  return Array.from({ length: 6 }, (_, index) => {
    const angle = (Math.PI / 180) * (60 * index - 30);
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as [number, number];
  });
}

export function markerStar(cx: number, cy: number, radius: number): [number, number][] {
  return Array.from({ length: 10 }, (_, index) => {
    const size = index % 2 === 0 ? radius : radius * 0.45;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    return [cx + Math.cos(angle) * size, cy + Math.sin(angle) * size] as [number, number];
  });
}
