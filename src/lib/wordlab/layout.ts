import type { DesignSpec } from "../word-search/types";
import type { LabBlock, LabCell, LabPage, LabSheet, LabShape } from "./types";
import { pageSizeFor } from "../word-search/layout";
import { textWidthEm } from "./fontMetrics";

export type Rect = { x: number; y: number; w: number; h: number };

export type PlacedLine = {
  text: string;
  x: number;
  y: number;
  size: number;
  bold?: boolean;
  align: "left" | "center";
};

export type PlacedGridCell = {
  rect: Rect;
  text: string;
  /** Font size chosen so the text fits the cell width, in inches. */
  size: number;
  sub?: string;
  subSize?: number;
  style: NonNullable<LabCell["style"]>;
};

export type PlacedTableRow = {
  y: number;
  h: number;
  blank: boolean;
  blanks: boolean[];
  cells: { x: number; w: number; lines: PlacedLine[] }[];
};

export type PlacedBlock =
  | { type: "text"; height: number; lines: PlacedLine[] }
  | { type: "bank"; height: number; rect: Rect; title?: PlacedLine; lines: PlacedLine[] }
  | { type: "grid"; height: number; x: number; y: number; cell: number; rows: PlacedGridCell[][]; thickEvery?: number }
  | { type: "figure"; height: number; rect: Rect; shapes: LabShape[] }
  | {
      type: "table";
      height: number;
      x: number;
      y: number;
      widths: number[];
      header?: { height: number; cells: { x: number; w: number; lines: PlacedLine[] }[] };
      rows: PlacedTableRow[];
    }
  | { type: "spacer"; height: number };

export type LabLayout = {
  pageW: number;
  pageH: number;
  margin: number;
  contentW: number;
  header: Rect | null;
  title: Rect;
  titleFontSize: number;
  /** Wrapped title lines, centred on the title box. */
  titleLines: string[];
  subtitle: Rect | null;
  subtitleFontSize: number;
  subtitleLines: string[];
  note: Rect | null;
  noteFontSize: number;
  noteLines: string[];
  instructions: Rect | null;
  instructionFontSize: number;
  instructionLines: string[];
  footerY: number;
  font: number;
  blocks: PlacedBlock[];
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const MAX_FONT = 0.17;
const MIN_FONT = 0.07;
/** How far the whole sheet may shrink to stay on one page when even the smallest font overflows. */
const MIN_FIT_SCALE = 0.5;

function lineWidth(value: string, size: number, design: DesignSpec, bold = false): number {
  return textWidthEm(value, design.font, bold) * size;
}

/** Greedy word wrap measured with the same font metrics the PDF uses. */
function wrapText(value: string, width: number, size: number, design: DesignSpec, bold = false): string[] {
  const words = String(value ?? "")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return [""];
  const limit = Math.max(size, width);
  const lines: string[] = [];
  let current = "";

  const fits = (text: string) => lineWidth(text, size, design, bold) <= limit;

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
  return lines.length ? lines : [""];
}

function measureBlocks(
  blocks: LabBlock[],
  contentW: number,
  fs: number,
  top: number,
  margin: number,
  design: DesignSpec,
  figureScale = 1
): PlacedBlock[] {
  const placed: PlacedBlock[] = [];
  let cursor = top;

  blocks.forEach((block) => {
    if (block.type === "text") {
      const size = block.size === "small" ? fs * 0.82 : block.size === "large" ? fs * 1.25 : fs;
      const lines = wrapText(block.text, contentW, size, design, block.bold).map((line, index) => ({
        text: line,
        x: block.align === "center" ? margin + contentW / 2 : margin,
        y: cursor + size * 0.95 + index * size * 1.5,
        size,
        bold: block.bold,
        align: block.align ?? "left",
      }));
      const height = Math.max(1, lines.length) * size * 1.5;
      placed.push({ type: "text", height, lines });
      cursor += height;
      return;
    }

    if (block.type === "bank") {
      const size = fs * 0.95;
      const pad = fs * 0.55;
      const titleHeight = block.title ? size * 1.5 : 0;
      const lines = wrapText(block.words.join("    "), contentW - pad * 2, size, design).map((line, index) => ({
        text: line,
        x: margin + pad,
        y: cursor + pad + titleHeight + size * 0.95 + index * size * 1.45,
        size,
        align: "left" as const,
      }));
      const height = pad * 2 + titleHeight + Math.max(1, lines.length) * size * 1.45;
      placed.push({
        type: "bank",
        height,
        rect: { x: margin, y: cursor, w: contentW, h: height },
        title: block.title
          ? {
              text: block.title,
              x: margin + pad,
              y: cursor + pad + size * 0.8,
              size: size * 0.9,
              bold: true,
              align: "left",
            }
          : undefined,
        lines,
      });
      cursor += height;
      return;
    }

    if (block.type === "grid") {
      const cols = Math.max(1, ...block.rows.map((row) => row.length));
      const cell = Math.min(contentW / cols, fs * 6);
      const x = margin + (contentW - cols * cell) / 2;
      const rows: PlacedGridCell[][] = block.rows.map((row, rowIndex) => {
        const rowOffset = (cols - row.length) * cell * 0.5;
        return row.map((item, columnIndex) => {
          const text = item.text ?? "";
          const baseSize = text.length > 2 ? cell * 0.28 : cell * 0.4;
          const textEm = text ? textWidthEm(text, design.font) : 0;
          const size = textEm > 0 ? Math.min(baseSize, (cell * 0.86) / textEm) : baseSize;
          const subEm = item.sub ? textWidthEm(item.sub, design.font) : 0;
          const subSize = item.sub ? Math.min(cell * 0.2, (cell * 0.84) / Math.max(0.01, subEm)) : cell * 0.2;
          return {
            rect: { x: x + rowOffset + columnIndex * cell, y: cursor + rowIndex * cell, w: cell, h: cell },
            text,
            size,
            sub: item.sub,
            subSize,
            style: item.style ?? "plain",
          };
        });
      });
      const height = block.rows.length * cell;
      placed.push({ type: "grid", height, x, y: cursor, cell, rows, thickEvery: block.thickEvery });
      cursor += height;
      return;
    }

    if (block.type === "figure") {
      const height = Math.min(contentW / block.aspect, contentW * 0.92) * figureScale;
      // At full size the figure keeps the full content width, as the puzzle art expects;
      // only a squeezed figure is re-proportioned around its own centre.
      const width = figureScale < 1 ? Math.min(contentW, height * block.aspect) : contentW;
      placed.push({
        type: "figure",
        height,
        rect: { x: margin + (contentW - width) / 2, y: cursor, w: width, h: height },
        shapes: block.shapes,
      });
      cursor += height;
      return;
    }

    if (block.type === "table") {
      const rawWidths = block.widths && block.widths.length ? block.widths : Array.from({ length: Math.max(1, ...block.rows.map((row) => row.cells.length), block.header?.length ?? 0) }, () => 1);
      const sum = rawWidths.reduce((total, value) => total + Math.max(0.0001, value), 0);
      const widths = rawWidths.map((value) => Math.max(0.05, value) / sum);
      let tableCursor = cursor;
      let header: { height: number; cells: { x: number; w: number; lines: PlacedLine[] }[] } | undefined;

      if (block.header) {
        let x = margin;
        const cells = block.header.map((cell, index) => {
          const w = widths[index] * contentW;
          const lines = wrapText(cell, w - fs * 0.4, fs * 0.82, design, true).map((line, lineIndex) => ({
            text: line,
            x: x + fs * 0.2,
            y: tableCursor + fs * 0.85 + lineIndex * fs * 1.2,
            size: fs * 0.82,
            bold: true,
            align: "left" as const,
          }));
          const entry = { x, w, lines };
          x += w;
          return entry;
        });
        const height = fs * 1.5;
        header = { height, cells };
        tableCursor += height;
      }

      const rows: PlacedTableRow[] = block.rows.map((row) => {
        const blankCells = row.cells.map((_, index) => Boolean(row.blank || row.blanks?.[index]));
        const cells = widths.map((fraction, index) => {
          const x = margin + widths.slice(0, index).reduce((total, value) => total + value, 0) * contentW;
          const w = fraction * contentW;
          const text = row.cells[index] ?? "";
          const lines = blankCells[index]
            ? []
            : wrapText(text, w - fs * 0.5, fs, design).map((line, lineIndex) => ({
                text: line,
                x: x + fs * 0.25,
                y: tableCursor + fs * 0.7 + lineIndex * fs * 1.35,
                size: fs,
                align: "left" as const,
              }));
          return { x, w, lines };
        });
        const maxLines = Math.max(1, ...cells.map((cell) => cell.lines.length));
        const h = maxLines * fs * 1.35 + fs * 0.55;
        const placedRow = { y: tableCursor, h, blank: Boolean(row.blank), cells, blanks: blankCells };
        tableCursor += h;
        return placedRow;
      });

      const height = tableCursor - cursor;
      placed.push({ type: "table", height, x: margin, y: cursor, widths, header, rows });
      cursor += height;
      return;
    }

    const height = fs * 0.8;
    placed.push({ type: "spacer", height });
    cursor += height;
  });

  return placed;
}

function blocksHeight(blocks: PlacedBlock[]): number {
  return blocks.reduce((total, block) => total + block.height, 0);
}

export function labLayout(page: LabPage, design: DesignSpec, solution = false): LabLayout {
  const { width: pageW, height: pageH } = pageSizeFor(design);
  const margin = clamp(Math.min(pageW, pageH) * 0.072, 0.26, 0.7);
  const contentW = pageW - margin * 2;
  const footerY = pageH - margin * 0.5;
  let cursor = margin;

  const headerHeight = design.headerImage ? clamp(design.headerImageHeight, 0.5, 2.2) : 0;
  const header: Rect | null = headerHeight ? { x: margin, y: cursor, w: contentW, h: headerHeight } : null;
  if (header) cursor += headerHeight + 0.14;

  const titleFontSize = clamp(pageW * 0.05, 0.16, 0.44) * (design.titleScale || 1);
  const titleLines = wrapText(page.title || "Puzzle", contentW, titleFontSize, design, true);
  const titleHeight = titleLines.length * titleFontSize * 1.18;
  const title: Rect = { x: margin, y: cursor, w: contentW, h: titleHeight };
  cursor += titleHeight + 0.06;

  const subtitleFontSize = titleFontSize * 0.5;
  const subtitleLines = page.subtitle.trim() ? wrapText(page.subtitle, contentW, subtitleFontSize, design) : [];
  const subtitle: Rect | null = subtitleLines.length
    ? { x: margin, y: cursor, w: contentW, h: subtitleLines.length * subtitleFontSize * 1.35 }
    : null;
  if (subtitle) cursor += subtitle.h + 0.05;

  const instructionFontSize = clamp(pageW * 0.026, 0.07, 0.13);
  const noteFontSize = instructionFontSize * 1.02;
  const noteLines = solution && page.note ? wrapText(page.note, contentW, noteFontSize, design, true) : [];
  const note: Rect | null = noteLines.length
    ? { x: margin, y: cursor, w: contentW, h: noteLines.length * noteFontSize * 1.45 }
    : null;
  if (note) cursor += note.h + 0.06;

  const instructionLines =
    !solution && design.showInstructions && page.instructions
      ? wrapText(page.instructions, contentW, instructionFontSize, design)
      : [];
  const instructions: Rect | null =
    instructionLines.length > 0
      ? { x: margin, y: cursor, w: contentW, h: instructionLines.length * instructionFontSize * 1.45 }
      : null;
  if (instructions) cursor += instructions.h + 0.12;

  const availableHeight = Math.max(1.6, footerY - 0.12 - cursor);
  let chosen: PlacedBlock[] = [];
  let font = MIN_FONT;
  let fitted = false;

  for (let candidate = MAX_FONT; candidate >= MIN_FONT; candidate -= 0.005) {
    const gap = candidate * 0.7;
    const full = measureBlocks(page.sheet.blocks, contentW, candidate, cursor, margin, design);
    const gapTotal = Math.max(0, full.length - 1) * gap;
    // Figures give up their space before the text does, so a large diagram never
    // squeezes a table down to an unreadable size.
    const figureHeight = full.reduce((total, block) => total + (block.type === "figure" ? block.height : 0), 0);
    const fixedHeight = blocksHeight(full) - figureHeight;
    const figureBudget = availableHeight - fixedHeight - gapTotal;
    const figureScale = figureHeight > 0 ? clamp(figureBudget / figureHeight, 0.3, 1) : 1;
    const measured = figureScale < 1 ? measureBlocks(page.sheet.blocks, contentW, candidate, cursor, margin, design, figureScale) : full;
    const total = blocksHeight(measured) + gapTotal;
    // Apply the gaps between blocks.
    let offset = 0;
    const shifted = measured.map((block) => {
      const next = shiftBlock(block, offset);
      offset += gap;
      return next;
    });
    chosen = shifted;
    font = candidate;
    if (total <= availableHeight) {
      fitted = true;
      break;
    }
  }

  // Fixed-size blocks (figures and grids) cannot be shrunk by the font search alone,
  // so scale the whole sheet down rather than let it run off the page.
  if (!fitted) {
    const gap = font * 0.7;
    const total = blocksHeight(chosen) + Math.max(0, chosen.length - 1) * gap;
    const scale = Math.max(MIN_FIT_SCALE, Math.min(1, availableHeight / Math.max(0.01, total)));
    chosen = chosen.map((block) => scaleBlock(block, scale, cursor, margin, contentW));
    font *= scale;
  }

  return {
    pageW,
    pageH,
    margin,
    contentW,
    header,
    title,
    titleFontSize,
    titleLines,
    subtitle,
    subtitleFontSize,
    subtitleLines,
    note,
    noteFontSize,
    noteLines,
    instructions,
    instructionFontSize,
    instructionLines,
    footerY,
    font,
    blocks: chosen,
  };
}

function shiftLine(line: PlacedLine, dy: number): PlacedLine {
  return { ...line, y: line.y + dy };
}

function shiftBlock(block: PlacedBlock, dy: number): PlacedBlock {
  if (!dy) return block;
  if (block.type === "text") return { ...block, lines: block.lines.map((line) => shiftLine(line, dy)) };
  if (block.type === "bank") {
    return {
      ...block,
      rect: { ...block.rect, y: block.rect.y + dy },
      title: block.title ? shiftLine(block.title, dy) : undefined,
      lines: block.lines.map((line) => shiftLine(line, dy)),
    };
  }
  if (block.type === "grid") {
    return {
      ...block,
      y: block.y + dy,
      rows: block.rows.map((row) =>
        row.map((cell) => ({ ...cell, rect: { ...cell.rect, y: cell.rect.y + dy } }))
      ),
    };
  }
  if (block.type === "figure") {
    return { ...block, rect: { ...block.rect, y: block.rect.y + dy } };
  }
  if (block.type === "table") {
    return {
      ...block,
      y: block.y + dy,
      header: block.header
        ? {
            ...block.header,
            cells: block.header.cells.map((cell) => ({ ...cell, lines: cell.lines.map((line) => shiftLine(line, dy)) })),
          }
        : undefined,
      rows: block.rows.map((row) => ({
        ...row,
        y: row.y + dy,
        cells: row.cells.map((cell) => ({ ...cell, lines: cell.lines.map((line) => shiftLine(line, dy)) })),
      })),
    };
  }
  return block;
}

/** Uniformly shrinks a placed block about the top of the block area. */
function scaleBlock(block: PlacedBlock, scale: number, top: number, margin: number, contentW: number): PlacedBlock {
  if (scale === 1) return block;
  const y = (value: number) => top + (value - top) * scale;
  const centre = margin + contentW / 2;

  if (block.type === "text") {
    return {
      ...block,
      height: block.height * scale,
      lines: block.lines.map((line) => ({
        ...line,
        y: y(line.y),
        size: line.size * scale,
        x: line.align === "center" ? centre : line.x,
      })),
    };
  }
  if (block.type === "bank") {
    return {
      ...block,
      height: block.height * scale,
      rect: { ...block.rect, y: y(block.rect.y), h: block.rect.h * scale },
      title: block.title ? { ...block.title, y: y(block.title.y), size: block.title.size * scale } : undefined,
      lines: block.lines.map((line) => ({ ...line, y: y(line.y), size: line.size * scale })),
    };
  }
  if (block.type === "grid") {
    const cell = block.cell * scale;
    const cols = Math.max(...block.rows.map((row) => row.length), 1);
    const gridTop = y(block.y);
    const gridLeft = margin + (contentW - cols * cell) / 2;
    return {
      ...block,
      height: block.height * scale,
      y: gridTop,
      x: gridLeft,
      cell,
      rows: block.rows.map((row, rowIndex) =>
        row.map((cellEntry, columnIndex) => ({
          ...cellEntry,
          rect: { x: gridLeft + columnIndex * cell, y: gridTop + rowIndex * cell, w: cell, h: cell },
          size: cellEntry.size * scale,
          subSize: cellEntry.subSize ? cellEntry.subSize * scale : undefined,
        }))
      ),
    };
  }
  if (block.type === "figure") {
    const w = block.rect.w * scale;
    const h = block.rect.h * scale;
    return { ...block, height: block.height * scale, rect: { x: centre - w / 2, y: y(block.rect.y), w, h } };
  }
  if (block.type === "table") {
    return {
      ...block,
      height: block.height * scale,
      y: y(block.y),
      header: block.header
        ? {
            height: block.header.height * scale,
            cells: block.header.cells.map((cell) => ({
              ...cell,
              lines: cell.lines.map((line) => ({ ...line, y: y(line.y), size: line.size * scale })),
            })),
          }
        : undefined,
      rows: block.rows.map((row) => ({
        ...row,
        y: y(row.y),
        h: row.h * scale,
        cells: row.cells.map((cell) => ({
          ...cell,
          lines: cell.lines.map((line) => ({ ...line, y: y(line.y), size: line.size * scale })),
        })),
      })),
    };
  }
  return { ...block, height: block.height * scale };
}

export type { LabSheet };
