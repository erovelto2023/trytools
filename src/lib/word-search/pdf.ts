import type { jsPDF } from "jspdf";
import type { BookSpec, DecorativePattern, DesignSpec, Puzzle } from "./types";
import {
  generatePuzzle,
  hexToRgb,
  capsulePoints,
  listWordsFor,
  mysteryWordsOf,
  placementGeometry,
  tintColor,
} from "./generator";
import { layoutFor, pageSizeFor, letterFor, type Rect } from "./layout";
import { defaultDesign, paletteFor } from "./presets";
import { configForCard, cardSizeFor } from "../cards/tools";
import { buildDeckPages } from "../cards/layout";
import type { CardDeckPages, CardDeckSnapshot } from "../cards/types";
import { decorativeShapes, type Shape } from "./patterns";
import type { CrosswordPuzzle } from "../crossword/types";
import { drawCrosswordPage } from "../crossword/pdf";
import type { DoublePuzzle } from "../double/types";
import { drawDoublePage } from "../double/pdf";
import type { FallenPuzzle } from "../fallen/types";
import { drawFallenPage } from "../fallen/pdf";
import type { MathSquarePuzzle } from "../mathsquares/types";
import { drawMathSquaresPage } from "../mathsquares/pdf";
import type { LetterTilesPuzzle } from "../lettertiles/types";
import { drawLetterTilesPage } from "../lettertiles/pdf";
import type { CryptogramPuzzle } from "../cryptogram/types";
import { drawCryptogramPage } from "../cryptogram/pdf";
import type { NumberBlocksPuzzle } from "../numberblocks/types";
import { drawNumberBlocksPage } from "../numberblocks/pdf";
import type { LabPage } from "../wordlab/types";
import { drawLabPage } from "../wordlab/pdf";
import type { CardSheet } from "../cards/types";
import { drawCardOpsPage, drawCardSheet } from "../cards/pdf";
import type { BoardSheet, BoardSnapshot } from "../boards/types";
import { buildBoardBookSheets } from "../boards/book";

export type PdfPage =
  | { kind: "puzzle"; puzzle: Puzzle }
  | { kind: "solution"; puzzle: Puzzle }
  | { kind: "crossword"; puzzle: CrosswordPuzzle }
  | { kind: "crosswordSolution"; puzzle: CrosswordPuzzle }
  | { kind: "doublePuzzle"; puzzle: DoublePuzzle }
  | { kind: "doubleSolution"; puzzle: DoublePuzzle }
  | { kind: "fallenPuzzle"; puzzle: FallenPuzzle }
  | { kind: "fallenSolution"; puzzle: FallenPuzzle }
  | { kind: "mathSquaresPuzzle"; puzzle: MathSquarePuzzle }
  | { kind: "mathSquaresSolution"; puzzle: MathSquarePuzzle }
  | { kind: "letterTilesPuzzle"; puzzle: LetterTilesPuzzle }
  | { kind: "letterTilesSolution"; puzzle: LetterTilesPuzzle }
  | { kind: "cryptogramPuzzle"; puzzle: CryptogramPuzzle }
  | { kind: "cryptogramSolution"; puzzle: CryptogramPuzzle }
  | { kind: "numberBlocksPuzzle"; puzzle: NumberBlocksPuzzle }
  | { kind: "numberBlocksSolution"; puzzle: NumberBlocksPuzzle }
  | { kind: "labPuzzle"; page: LabPage }
  | { kind: "labSolution"; page: LabPage }
  | { kind: "cardFronts"; sheet: CardSheet }
  | { kind: "cardBacks"; sheet: CardSheet }
  | { kind: "board"; sheet: BoardSheet }
  | { kind: "cover"; title: string; subtitle?: string; author?: string }
  | { kind: "title"; title: string; subtitle?: string; author?: string }
  | { kind: "toc"; entries: { label: string; page: number }[] }
  | { kind: "decorate"; title?: string; note?: string; pattern?: DecorativePattern }
  | {
      kind: "mystery";
      title?: string;
      note?: string;
      entries: { label: string; blanks: number }[];
    }
  | {
      kind: "answers";
      title?: string;
      note?: string;
      entries: { label: string; words: string[] }[];
      answer: string;
    }
  | { kind: "blank" };

export type PdfJob = {
  design: DesignSpec;
  pages: PdfPage[];
  title?: string;
  fileName: string;
};

type Doc = jsPDF;

const CLAMP = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function applyOpacity(doc: Doc, opacity: number): boolean {
  const anyDoc = doc as unknown as {
    setGState?: (state: unknown) => void;
    GState?: new (options: { opacity: number }) => unknown;
  };
  if (!anyDoc.setGState || !anyDoc.GState) return false;
  try {
    anyDoc.setGState(new anyDoc.GState({ opacity }));
    return true;
  } catch {
    return false;
  }
}

function setFill(doc: Doc, hex: string) {
  const [r, g, b] = hexToRgb(hex);
  doc.setFillColor(r, g, b);
}

function setInk(doc: Doc, hex: string) {
  const [r, g, b] = hexToRgb(hex);
  doc.setTextColor(r, g, b);
  doc.setDrawColor(r, g, b);
}

function setFont(doc: Doc, design: DesignSpec, sizePt: number, style: "normal" | "bold" = "normal") {
  doc.setFont(design.font, style);
  doc.setFontSize(sizePt);
}

function drawBackground(doc: Doc, design: DesignSpec, width: number, height: number) {
  if (design.background && design.background !== "transparent") {
    setFill(doc, design.background);
    doc.rect(0, 0, width, height, "F");
  }

  if (design.backgroundImage) {
    try {
      doc.saveGraphicsState();
      applyOpacity(doc, CLAMP(design.backgroundImageOpacity, 0.03, 1));
      doc.addImage(design.backgroundImage, formatFor(design.backgroundImage), 0, 0, width, height);
      doc.restoreGraphicsState();
    } catch {
      // A broken upload should never stop the rest of the page from rendering.
    }
  }
}

function formatFor(dataUrl: string): "PNG" | "JPEG" {
  return dataUrl.startsWith("data:image/png") ? "PNG" : "JPEG";
}

function drawCoverImage(doc: Doc, rect: Rect, dataUrl: string) {
  if (!dataUrl) return;
  try {
    const props = doc.getImageProperties(dataUrl);
    const scale = Math.min(rect.w / props.width, rect.h / props.height);
    const w = props.width * scale;
    const h = props.height * scale;
    doc.addImage(dataUrl, formatFor(dataUrl), rect.x + (rect.w - w) / 2, rect.y + (rect.h - h) / 2, w, h);
  } catch {
    // Ignore an unreadable image.
  }
}

function drawBorder(doc: Doc, design: DesignSpec, width: number, height: number, margin: number) {
  if (design.border === "none") return;
  const inset = margin * 0.5;
  const color = design.borderColor;
  const [r, g, b] = hexToRgb(color);
  doc.setDrawColor(r, g, b);
  doc.setLineCap("butt");

  if (design.border === "frame") {
    doc.setLineWidth(0.018);
    doc.rect(inset, inset, width - inset * 2, height - inset * 2, "S");
    return;
  }

  if (design.border === "double") {
    doc.setLineWidth(0.022);
    doc.rect(inset, inset, width - inset * 2, height - inset * 2, "S");
    doc.setLineWidth(0.008);
    doc.rect(inset + 0.07, inset + 0.07, width - (inset + 0.07) * 2, height - (inset + 0.07) * 2, "S");
    return;
  }

  if (design.border === "rounded") {
    doc.setLineWidth(0.02);
    doc.roundedRect(inset, inset, width - inset * 2, height - inset * 2, 0.18, 0.18, "S");
    return;
  }

  if (design.border === "dots") {
    doc.setLineWidth(0.01);
    const step = 0.16;
    const radius = 0.016;
    for (let x = inset; x <= width - inset; x += step) {
      doc.circle(x, inset, radius, "S");
      doc.circle(x, height - inset, radius, "S");
    }
    for (let y = inset; y <= height - inset; y += step) {
      doc.circle(inset, y, radius, "S");
      doc.circle(width - inset, y, radius, "S");
    }
    return;
  }

  if (design.border === "waves") {
    doc.setLineWidth(0.014);
    const amplitude = 0.035;
    const wavelength = 0.5;
    const segments = Math.max(40, Math.round(width / 0.05));
    [inset + 0.05, height - inset - 0.05].forEach((baseY) => {
      let previous = { x: inset, y: baseY };
      for (let index = 1; index <= segments; index += 1) {
        const x = inset + ((width - inset * 2) * index) / segments;
        const y = baseY + Math.sin((x / wavelength) * Math.PI * 2) * amplitude;
        doc.line(previous.x, previous.y, x, y);
        previous = { x, y };
      }
    });
    return;
  }

  // Chevrons
  doc.setLineWidth(0.014);
  const size = 0.1;
  [inset + 0.04, height - inset - 0.04].forEach((baseY) => {
    const points: { x: number; y: number }[] = [];
    for (let x = inset; x <= width - inset; x += size) {
      points.push({ x, y: baseY + (Math.round((x - inset) / size) % 2 === 0 ? -size / 2 : size / 2) });
    }
    points.forEach((point, index) => {
      if (index === 0) return;
      doc.line(points[index - 1].x, points[index - 1].y, point.x, point.y);
    });
  });
}

function drawShapes(doc: Doc, shapes: Shape[], color: string, lineWidth: number) {
  const [r, g, b] = hexToRgb(color);
  doc.setDrawColor(r, g, b);
  doc.setLineWidth(lineWidth);
  doc.setLineCap("round");

  for (const shape of shapes) {
    if (shape.kind === "circle") {
      doc.circle(shape.cx, shape.cy, shape.r, "S");
      continue;
    }
    if (shape.kind === "line") {
      doc.line(shape.x1, shape.y1, shape.x2, shape.y2);
      continue;
    }
    const points = shape.points;
    if (points.length < 2) continue;
    const deltas = points.slice(1).map((point, index) => [
      point.x - points[index].x,
      point.y - points[index].y,
    ]);
    doc.lines(deltas, points[0].x, points[0].y, [1, 1], "S", shape.closed);
  }
}

function drawSolutionMarks(
  doc: Doc,
  puzzle: Puzzle,
  design: DesignSpec,
  gridX: number,
  gridY: number,
  cell: number
) {
  if (design.solutionStyle === "none") return;
  const colors = paletteFor(design.palette);
  doc.setLineCap("round");

  for (const placement of puzzle.placements) {
    const geometry = placementGeometry(placement, cell, cell);
    const x1 = gridX + geometry.startX;
    const y1 = gridY + geometry.startY;
    const x2 = gridX + geometry.endX;
    const y2 = gridY + geometry.endY;
    const color = colors[placement.colorIndex % colors.length];

    if (design.solutionStyle === "highlight") {
      const [r, g, b] = hexToRgb(tintColor(color, 0.35));
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(cell * 0.8);
      doc.line(x1, y1, x2, y2);
      continue;
    }

    const points = capsulePoints(x1, y1, x2, y2, cell * 0.48);
    const [r, g, b] = hexToRgb(color);
    doc.setDrawColor(r, g, b);
    // Keep the outline readable when the grid is small: never below ~1pt.
    doc.setLineWidth(Math.max(0.014, cell * 0.065));
    const deltas = points.slice(1).map((point, index) => [
      point.x - points[index].x,
      point.y - points[index].y,
    ]);
    doc.lines(deltas, points[0].x, points[0].y, [1, 1], "S", true);
  }

  doc.setLineCap("butt");
  doc.setLineWidth(0.01);
}

function drawPuzzlePage(doc: Doc, puzzle: Puzzle, design: DesignSpec, solution: boolean) {
  const { spec, grid, mask } = puzzle;
  const shaped = (spec.shape?.kind ?? "rectangle") !== "rectangle";
  const listWords = listWordsFor(puzzle);
  const showMysteryNote = solution && design.showMysteryAnswers && puzzle.mystery.length > 0;
  const layout = layoutFor({
    design,
    rows: spec.rows,
    cols: spec.cols,
    words: listWords,
    title: spec.title,
    subtitle: spec.subtitle,
    listNote: showMysteryNote,
  });

  if (layout.header) drawCoverImage(doc, layout.header, design.headerImage);

  const titleBox = layout.title;
  if (titleBox) {
    setInk(doc, design.titleColor);
    setFont(doc, design, layout.titleFontSize * 72, "bold");
    const lines = doc.splitTextToSize(spec.title, titleBox.w) as string[];
    const lineHeight = layout.titleFontSize * 1.18;
    lines.slice(0, 3).forEach((line, index) => {
      doc.text(line, titleBox.x + titleBox.w / 2, titleBox.y + index * lineHeight, {
        align: "center",
        baseline: "top",
      });
    });
  }

  const subtitleBox = layout.subtitle;
  if (subtitleBox) {
    setInk(doc, design.titleColor);
    setFont(doc, design, layout.subtitleFontSize * 72, "normal");
    const lines = doc.splitTextToSize(spec.subtitle, subtitleBox.w) as string[];
    const lineHeight = layout.subtitleFontSize * 1.3;
    lines.slice(0, 2).forEach((line, index) => {
      doc.text(line, subtitleBox.x + subtitleBox.w / 2, subtitleBox.y + index * lineHeight, {
        align: "center",
        baseline: "top",
      });
    });
  }

  if (layout.instructions) {
    setInk(doc, tintColor(design.gridColor, 0.35));
    setFont(doc, design, CLAMP(layout.pageW * 0.026, 0.07, 0.13) * 72, "normal");
    const lines = doc.splitTextToSize(design.instructionsText, layout.instructions.w) as string[];
    const lineHeight = CLAMP(layout.pageW * 0.026, 0.07, 0.13) * 1.35;
    lines.slice(0, 3).forEach((line, index) => {
      doc.text(line, layout.instructions!.x + layout.instructions!.w / 2, layout.instructions!.y + index * lineHeight, {
        align: "center",
        baseline: "top",
      });
    });
  }

  if (solution) drawSolutionMarks(doc, puzzle, design, layout.grid.x, layout.grid.y, layout.cell);

  if (design.gridLines) {
    const [r, g, b] = hexToRgb(tintColor(design.gridColor, 0.78));
    doc.setDrawColor(r, g, b);
    doc.setLineWidth(0.004);
    if (shaped) {
      // Shaped puzzles outline each used cell instead of the whole rectangle.
      for (let row = 0; row < spec.rows; row += 1) {
        for (let col = 0; col < spec.cols; col += 1) {
          if (!mask[row][col]) continue;
          doc.rect(
            layout.grid.x + col * layout.cell,
            layout.grid.y + row * layout.cell,
            layout.cell,
            layout.cell,
            "S"
          );
        }
      }
    } else {
      for (let row = 0; row <= spec.rows; row += 1) {
        doc.line(layout.grid.x, layout.grid.y + row * layout.cell, layout.grid.x + layout.grid.w, layout.grid.y + row * layout.cell);
      }
      for (let col = 0; col <= spec.cols; col += 1) {
        doc.line(layout.grid.x + col * layout.cell, layout.grid.y, layout.grid.x + col * layout.cell, layout.grid.y + layout.grid.h);
      }
    }
  }

  setInk(doc, design.gridColor);
  setFont(doc, design, Math.max(5, layout.cell * 72 * 0.58), "bold");

  for (let row = 0; row < spec.rows; row += 1) {
    for (let col = 0; col < spec.cols; col += 1) {
      const letter = grid[row][col];
      if (!letter || !mask[row]?.[col]) continue;
      doc.text(
        letterFor(letter, design),
        layout.grid.x + (col + 0.5) * layout.cell,
        layout.grid.y + (row + 0.5) * layout.cell,
        { align: "center", baseline: "middle" }
      );
    }
  }

  if (layout.wordList) {
    const list = layout.wordList;
    const words = listWords;
    const colors = paletteFor(design.palette);
    const colorByWord = new Map<string, number>();
    puzzle.placements.forEach((placement) => colorByWord.set(placement.word, placement.colorIndex));

    let noteOffset = 0;
    if (layout.wordListNote && puzzle.mystery.length > 0) {
      const noteSize = CLAMP(layout.pageW * 0.026, 0.07, 0.13);
      setFont(doc, design, noteSize * 72, "normal");
      setInk(doc, tintColor(design.gridColor, 0.2));
      const note = `Not in the grid: ${puzzle.mystery.join(", ")}`;
      const line = (doc.splitTextToSize(note, layout.wordListNote.w) as string[])[0] ?? note;
      doc.text(line, layout.wordListNote.x, layout.wordListNote.y + 0.03, { baseline: "top" });
      noteOffset = layout.wordListNote.h;
    }

    setFont(doc, design, layout.wordListFontSize * 72, "normal");
    const columnWidth = list.w / layout.wordListColumns;
    const rowHeight = layout.wordListFontSize * 1.85;
    const listRows = Math.ceil(words.length / layout.wordListColumns);
    const areaY = list.y + noteOffset;
    const areaHeight = list.h - noteOffset;
    // Centre when it fits, otherwise start at the top so a long list never
    // climbs back into the puzzle grid.
    const startY = areaY + Math.max(0, (areaHeight - listRows * rowHeight) / 2) + rowHeight / 2;

    words.forEach((word, index) => {
      const column = Math.floor(index / Math.ceil(words.length / layout.wordListColumns));
      const row = index % Math.ceil(words.length / layout.wordListColumns);
      const x = list.x + column * columnWidth + 0.03;
      const y = startY + row * rowHeight;
      const colorIndex = colorByWord.get(word);

      // Colour-coded words belong on the answer key, where they match the
      // solution bars; on the puzzle page they would give the answers away.
      if (solution && design.colorizeWordList && colorIndex !== undefined) {
        const width = doc.getTextWidth(word) + 0.12;
        setFill(doc, tintColor(colors[colorIndex % colors.length], 0.45));
        doc.rect(x - 0.06, y - rowHeight * 0.42, width, rowHeight * 0.78, "F");
      }

      setInk(doc, design.gridColor);
      setFont(doc, design, layout.wordListFontSize * 72, "normal");
      doc.text(word, x, y, { baseline: "middle" });
    });
  }
}

function drawCoverPage(
  doc: Doc,
  design: DesignSpec,
  kind: "cover" | "title",
  title: string,
  subtitle: string,
  author: string
) {
  const { width, height } = pageSizeFor(design);
  const margin = CLAMP(Math.min(width, height) * 0.072, 0.26, 0.65);
  const contentW = width - margin * 2;

  if (kind === "cover") {
    const artArea: Rect = {
      x: margin,
      y: height * 0.52,
      w: contentW,
      h: height * 0.34,
    };
    drawShapes(doc, decorativeShapes("mandala", artArea, 11), tintColor(design.borderColor, 0.55), 0.012);
  }

  const titleTop = kind === "cover" ? height * 0.16 : height * 0.28;
  const titleSize = CLAMP(width * 0.1, 0.22, 0.85) * CLAMP(design.titleScale, 0.7, 1.6);
  setInk(doc, design.titleColor);
  setFont(doc, design, titleSize * 72, "bold");
  const lines = doc.splitTextToSize(title || "Word Search", contentW) as string[];
  lines.slice(0, 4).forEach((line, index) => {
    doc.text(line, width / 2, titleTop + index * titleSize * 1.2, { align: "center", baseline: "top" });
  });

  if (subtitle) {
    setFont(doc, design, titleSize * 72 * 0.36, "normal");
    const subtitleLines = doc.splitTextToSize(subtitle, contentW) as string[];
    const top = titleTop + Math.min(lines.length, 4) * titleSize * 1.2 + 0.18;
    subtitleLines.slice(0, 3).forEach((line, index) => {
      doc.text(line, width / 2, top + index * titleSize * 0.5, { align: "center", baseline: "top" });
    });
  }

  if (author) {
    setFont(doc, design, CLAMP(width * 0.03, 0.09, 0.18) * 72, "normal");
    doc.text(author, width / 2, height - margin - 0.2, { align: "center", baseline: "bottom" });
  }
}

function drawTocPage(doc: Doc, design: DesignSpec, entries: { label: string; page: number }[]) {
  const { width, height } = pageSizeFor(design);
  const margin = CLAMP(Math.min(width, height) * 0.072, 0.26, 0.65);
  const contentW = width - margin * 2;
  let cursor = margin + 0.4;

  setInk(doc, design.titleColor);
  setFont(doc, design, CLAMP(width * 0.055, 0.14, 0.32) * 72, "bold");
  doc.text("Contents", width / 2, cursor, { align: "center", baseline: "top" });
  cursor += CLAMP(width * 0.055, 0.14, 0.32) * 1.8 + 0.2;

  const fontSize = CLAMP(width * 0.028, 0.08, 0.15);
  setFont(doc, design, fontSize * 72, "normal");
  const rowHeight = fontSize * 2;

  entries.slice(0, 42).forEach((entry) => {
    if (cursor > height - margin - 0.4) return;
    doc.text(entry.label, margin, cursor, { baseline: "top" });
    doc.text(String(entry.page), width - margin, cursor, { align: "right", baseline: "top" });
    const [r, g, b] = hexToRgb(tintColor(design.gridColor, 0.6));
    doc.setDrawColor(r, g, b);
    doc.setLineWidth(0.004);
    doc.line(margin, cursor + rowHeight * 0.78, width - margin, cursor + rowHeight * 0.78);
    cursor += rowHeight;
  });
}

function drawDecoratePage(
  doc: Doc,
  design: DesignSpec,
  title: string,
  note: string,
  pattern: DecorativePattern = "mandala"
) {
  const { width, height } = pageSizeFor(design);
  const margin = CLAMP(Math.min(width, height) * 0.072, 0.26, 0.65);
  const contentW = width - margin * 2;
  let top = margin;

  if (title) {
    setInk(doc, design.titleColor);
    setFont(doc, design, CLAMP(width * 0.06, 0.16, 0.4) * 72, "bold");
    const lines = doc.splitTextToSize(title, contentW) as string[];
    lines.slice(0, 2).forEach((line, index) => {
      doc.text(line, width / 2, top + index * CLAMP(width * 0.06, 0.16, 0.4) * 1.2, {
        align: "center",
        baseline: "top",
      });
    });
    top += Math.min(lines.length, 2) * CLAMP(width * 0.06, 0.16, 0.4) * 1.2 + 0.2;
  }

  const artHeight = height - top - margin - (note ? 0.9 : 0.2);
  const artArea: Rect = {
    x: margin,
    y: top,
    w: contentW,
    h: Math.max(1, artHeight),
  };
  drawShapes(doc, decorativeShapes(pattern, artArea, 23), design.borderColor, 0.012);

  if (note) {
    setInk(doc, tintColor(design.titleColor, 0.25));
    setFont(doc, design, CLAMP(width * 0.028, 0.08, 0.16) * 72, "normal");
    const lines = doc.splitTextToSize(note, contentW) as string[];
    lines.slice(0, 3).forEach((line, index) => {
      doc.text(line, width / 2, height - margin - 0.6 + index * 0.18, { align: "center", baseline: "top" });
    });
  }
}

function drawMysteryPage(
  doc: Doc,
  design: DesignSpec,
  title: string,
  note: string,
  entries: { label: string; blanks: number }[]
) {
  const { width, height } = pageSizeFor(design);
  const margin = CLAMP(Math.min(width, height) * 0.072, 0.26, 0.65);
  const contentW = width - margin * 2;
  const headingSize = CLAMP(width * 0.05, 0.14, 0.3);
  let cursor = margin + 0.3;

  setInk(doc, design.titleColor);
  setFont(doc, design, headingSize * 72, "bold");
  doc.text(title || "Collect the words", width / 2, cursor, { align: "center", baseline: "top" });
  cursor += headingSize * 1.45 + 0.14;

  const noteSize = CLAMP(width * 0.026, 0.075, 0.12);
  if (note) {
    setFont(doc, design, noteSize * 72, "normal");
    setInk(doc, tintColor(design.gridColor, 0.25));
    const lines = doc.splitTextToSize(note, contentW) as string[];
    lines.slice(0, 3).forEach((line, index) => {
      doc.text(line, width / 2, cursor + index * noteSize * 1.35, { align: "center", baseline: "top" });
    });
    cursor += Math.min(lines.length, 3) * noteSize * 1.35 + 0.12;
  }

  const rowHeight = CLAMP(height * 0.05, 0.26, 0.44);
  const fontSize = CLAMP(width * 0.028, 0.08, 0.15);
  const lineColor = hexToRgb(tintColor(design.gridColor, 0.5));
  const blankStart = margin + contentW * 0.58;

  entries.slice(0, 40).forEach((entry, index) => {
    if (cursor > height - margin - 0.45) return;
    setFont(doc, design, fontSize * 72, "normal");
    setInk(doc, design.gridColor);
    doc.text(`${index + 1}. ${entry.label || "Puzzle"}`, margin, cursor, { baseline: "top" });
    doc.setDrawColor(lineColor[0], lineColor[1], lineColor[2]);
    doc.setLineWidth(0.006);
    doc.line(blankStart, cursor + rowHeight * 0.62, width - margin, cursor + rowHeight * 0.62);
    cursor += rowHeight;
  });
}

function drawAnswersPage(
  doc: Doc,
  design: DesignSpec,
  title: string,
  note: string,
  entries: { label: string; words: string[] }[],
  answer: string
) {
  const { width, height } = pageSizeFor(design);
  const margin = CLAMP(Math.min(width, height) * 0.072, 0.26, 0.65);
  const contentW = width - margin * 2;
  const headingSize = CLAMP(width * 0.05, 0.14, 0.3);
  let cursor = margin + 0.3;

  setInk(doc, design.titleColor);
  setFont(doc, design, headingSize * 72, "bold");
  doc.text(title || "Mystery answer key", width / 2, cursor, { align: "center", baseline: "top" });
  cursor += headingSize * 1.45 + 0.14;

  const noteSize = CLAMP(width * 0.026, 0.075, 0.12);
  if (note) {
    setFont(doc, design, noteSize * 72, "normal");
    setInk(doc, tintColor(design.gridColor, 0.25));
    const lines = doc.splitTextToSize(note, contentW) as string[];
    lines.slice(0, 2).forEach((line, index) => {
      doc.text(line, width / 2, cursor + index * noteSize * 1.35, { align: "center", baseline: "top" });
    });
    cursor += Math.min(lines.length, 2) * noteSize * 1.35 + 0.12;
  }

  const fontSize = CLAMP(width * 0.027, 0.078, 0.14);
  const rowHeight = fontSize * 2;
  entries.slice(0, 34).forEach((entry, index) => {
    if (cursor > height - margin - 1.1) return;
    setFont(doc, design, fontSize * 72, "normal");
    setInk(doc, design.gridColor);
    const words = entry.words.join(", ") || "—";
    const line = doc.splitTextToSize(`${index + 1}. ${entry.label || "Puzzle"} — ${words}`, contentW) as string[];
    line.slice(0, 2).forEach((part, partIndex) => {
      doc.text(part, margin, cursor + partIndex * fontSize * 1.3, { baseline: "top" });
    });
    cursor += rowHeight;
  });

  if (answer.trim()) {
    const boxTop = height - margin - 0.95;
    setFill(doc, tintColor(design.gridColor, 0.88));
    doc.roundedRect(margin, boxTop, contentW, 0.72, 0.1, 0.1, "F");
    setFont(doc, design, noteSize * 72, "bold");
    setInk(doc, tintColor(design.gridColor, 0.2));
    doc.text("Final answer", margin + 0.16, boxTop + 0.14, { baseline: "top" });
    setFont(doc, design, CLAMP(width * 0.036, 0.1, 0.2) * 72, "bold");
    setInk(doc, design.titleColor);
    doc.text(answer.trim(), width / 2, boxTop + 0.44, { align: "center", baseline: "top" });
  }
}

function drawWatermark(doc: Doc, design: DesignSpec, width: number, height: number) {
  const text = design.watermarkText.trim();
  const hasImage = Boolean(design.watermarkImage);
  if (!text && !hasImage) return;

  doc.saveGraphicsState();
  const opacity = CLAMP(design.watermarkOpacity, 0.02, 0.6);
  const applied = applyOpacity(doc, opacity);

  if (text) {
    setInk(doc, applied ? design.titleColor : tintColor(design.titleColor, 0.8));
    setFont(doc, design, CLAMP(width * 0.09, 0.2, 0.7) * 72, "bold");
    doc.text(text, width / 2, height / 2, { align: "center", baseline: "middle", angle: 35 });
  }

  if (hasImage) {
    try {
      const props = doc.getImageProperties(design.watermarkImage);
      const targetW = width * 0.55;
      const targetH = (props.height / props.width) * targetW;
      doc.addImage(
        design.watermarkImage,
        formatFor(design.watermarkImage),
        width / 2 - targetW / 2,
        height / 2 - targetH / 2,
        targetW,
        targetH
      );
    } catch {
      // Ignore an unreadable watermark image.
    }
  }

  doc.restoreGraphicsState();
}

function drawFooter(doc: Doc, design: DesignSpec, pageNumber: number, total: number) {
  const { width, height } = pageSizeFor(design);
  if (!design.footerText && !design.pageNumbers) return;
  const margin = CLAMP(Math.min(width, height) * 0.072, 0.26, 0.65);
  const y = height - margin + 0.12;
  const size = CLAMP(height * 72 * 0.019, 7, 12);

  setFont(doc, design, size, "normal");
  setInk(doc, tintColor(design.gridColor, 0.4));

  if (design.footerText) {
    doc.text(design.footerText, margin, y, { baseline: "top" });
  }
  if (design.pageNumbers) {
    doc.text(`${pageNumber} / ${total}`, width - margin, y, { align: "right", baseline: "top" });
  }
}

function renderPage(doc: Doc, page: PdfPage, design: DesignSpec, pageNumber: number, total: number) {
  const { width, height } = pageSizeFor(design);
  const margin = CLAMP(Math.min(width, height) * 0.072, 0.26, 0.65);

  drawBackground(doc, design, width, height);
  drawBorder(doc, design, width, height, margin);

  switch (page.kind) {
    case "puzzle":
      drawPuzzlePage(doc, page.puzzle, design, false);
      break;
    case "solution":
      drawPuzzlePage(doc, page.puzzle, design, true);
      break;
    case "crossword":
      drawCrosswordPage(doc, page.puzzle, design, false);
      break;
    case "crosswordSolution":
      drawCrosswordPage(doc, page.puzzle, design, true);
      break;
    case "doublePuzzle":
      drawDoublePage(doc, page.puzzle, design, false);
      break;
    case "doubleSolution":
      drawDoublePage(doc, page.puzzle, design, true);
      break;
    case "fallenPuzzle":
      drawFallenPage(doc, page.puzzle, design, false);
      break;
    case "fallenSolution":
      drawFallenPage(doc, page.puzzle, design, true);
      break;
    case "mathSquaresPuzzle":
      drawMathSquaresPage(doc, page.puzzle, design, false);
      break;
    case "mathSquaresSolution":
      drawMathSquaresPage(doc, page.puzzle, design, true);
      break;
    case "letterTilesPuzzle":
      drawLetterTilesPage(doc, page.puzzle, design, false);
      break;
    case "letterTilesSolution":
      drawLetterTilesPage(doc, page.puzzle, design, true);
      break;
    case "cryptogramPuzzle":
      drawCryptogramPage(doc, page.puzzle, design, false);
      break;
    case "cryptogramSolution":
      drawCryptogramPage(doc, page.puzzle, design, true);
      break;
    case "numberBlocksPuzzle":
      drawNumberBlocksPage(doc, page.puzzle, design, false);
      break;
    case "numberBlocksSolution":
      drawNumberBlocksPage(doc, page.puzzle, design, true);
      break;
    case "labPuzzle":
      drawLabPage(doc, page.page, design, false);
      break;
    case "labSolution":
      drawLabPage(doc, page.page, design, true);
      break;
    case "cardFronts":
    case "cardBacks":
      drawCardSheet(doc, page.sheet, design, false);
      break;
    case "board":
      drawCardOpsPage(doc, page.sheet, design, false);
      break;
    case "cover":
      drawCoverPage(doc, design, "cover", page.title, page.subtitle ?? "", page.author ?? "");
      break;
    case "title":
      drawCoverPage(doc, design, "title", page.title, page.subtitle ?? "", page.author ?? "");
      break;
    case "toc":
      drawTocPage(doc, design, page.entries);
      break;
    case "decorate":
      drawDecoratePage(doc, design, page.title ?? "", page.note ?? "", page.pattern);
      break;
    case "mystery":
      drawMysteryPage(doc, design, page.title ?? "", page.note ?? "", page.entries);
      break;
    case "answers":
      drawAnswersPage(doc, design, page.title ?? "", page.note ?? "", page.entries, page.answer);
      break;
    default:
      break;
  }

  drawWatermark(doc, design, width, height);
  drawFooter(doc, design, pageNumber, total);
}

async function buildDocument(job: PdfJob): Promise<Doc> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const { width, height } = pageSizeFor(job.design);
  const doc = new JsPdf({
    unit: "in",
    format: [width, height],
    orientation: width > height ? "landscape" : "portrait",
    compress: true,
  });

  doc.setProperties({
    title: job.title || "Puzzle",
    creator: "TryTools",
  });

  job.pages.forEach((page, index) => {
    if (index > 0) doc.addPage([width, height], width > height ? "landscape" : "portrait");
    renderPage(doc, page, job.design, index + 1, job.pages.length);
  });

  return doc;
}

export async function downloadPdf(job: PdfJob): Promise<void> {
  const doc = await buildDocument(job);
  doc.save(job.fileName.endsWith(".pdf") ? job.fileName : `${job.fileName}.pdf`);
}

export async function pdfBytes(job: PdfJob): Promise<ArrayBuffer> {
  const doc = await buildDocument(job);
  return doc.output("arraybuffer") as ArrayBuffer;
}

export async function pdfBlobUrl(job: PdfJob): Promise<string> {
  const doc = await buildDocument(job);
  return String(doc.output("bloburl"));
}

export function puzzleFromSnapshot(snapshot: {
  title: string;
  subtitle: string;
  spec: Parameters<typeof generatePuzzle>[0];
}): Puzzle {
  const puzzle = generatePuzzle(snapshot.spec);
  return {
    ...puzzle,
    spec: { ...puzzle.spec, title: snapshot.title, subtitle: snapshot.subtitle },
  };
}

/** Maps a saved book to PDF pages, working out the contents page numbers first. */
export function bookToPdfPages(book: BookSpec, design?: DesignSpec): PdfPage[] {
  const pageDesign = design ?? defaultDesign();
  const deckCache = new Map<string, CardDeckPages | null>();
  const boardCache = new Map<string, BoardSheet[] | null>();

  function deckFor(snapshot: CardDeckSnapshot): CardDeckPages | null {
    const key = JSON.stringify(snapshot);
    const cached = deckCache.get(key);
    if (cached !== undefined) return cached;
    const config = configForCard(snapshot.tool);
    if (!config) {
      deckCache.set(key, null);
      return null;
    }
    try {
      const build = config.build(snapshot.spec);
      const deck = buildDeckPages({
        faces: build.deck.faces,
        backs: build.deck.backs,
        cardSize: cardSizeFor(config, snapshot.spec),
        design: pageDesign,
        includeBacks: Boolean(build.deck.backs?.length),
        cutMarks: true,
        sheetFooter: false,
      });
      deckCache.set(key, deck);
      return deck;
    } catch {
      deckCache.set(key, null);
      return null;
    }
  }

  function boardsFor(snapshot: BoardSnapshot): BoardSheet[] | null {
    const key = JSON.stringify(snapshot);
    if (boardCache.has(key)) return boardCache.get(key) ?? null;
    const sheets = buildBoardBookSheets(snapshot, pageDesign);
    boardCache.set(key, sheets);
    return sheets;
  }

  const entries: { label: string; page: number }[] = [];
  book.pages.forEach((page, index) => {
    if (
      (page.kind === "puzzle" ||
        page.kind === "decorate" ||
        page.kind === "cards" ||
        page.kind === "backs" ||
        page.kind === "board") &&
      page.title.trim()
    ) {
      entries.push({ label: page.title.trim(), page: index + 1 });
    }
  });

  const seenMystery = new Set<string>();
  const mysteryEntries = book.pages
    .filter((page) => page.kind === "puzzle" && page.puzzle)
    .map((page) => ({
      label: page.title || page.puzzle?.title || "Puzzle",
      words: mysteryWordsOf(page.puzzle!.spec),
    }))
    .filter((entry) => entry.words.length > 0)
    .filter((entry) => {
      const key = `${entry.label}|${entry.words.join(",")}`;
      if (seenMystery.has(key)) return false;
      seenMystery.add(key);
      return true;
    });

  return book.pages.map<PdfPage>((page) => {
    switch (page.kind) {
      case "cover":
        return {
          kind: "cover",
          title: page.title || book.title,
          subtitle: page.subtitle || book.subtitle,
          author: book.author,
        };
      case "title":
        return { kind: "title", title: page.title || book.title, subtitle: page.subtitle, author: book.author };
      case "toc":
        return { kind: "toc", entries };
      case "decorate":
        return { kind: "decorate", title: page.title, note: page.note, pattern: page.pattern };
      case "mystery":
        return {
          kind: "mystery",
          title: page.title,
          note: page.note,
          entries: mysteryEntries.map((entry) => ({ label: entry.label, blanks: entry.words.length })),
        };
      case "answers":
        return {
          kind: "answers",
          title: page.title,
          note: page.note,
          entries: mysteryEntries,
          answer: book.mysteryAnswer ?? "",
        };
      case "cards":
      case "backs": {
        if (!page.card) return { kind: "blank" };
        const deck = deckFor(page.card);
        const sheets = page.kind === "cards" ? deck?.fronts : deck?.backs;
        const index = Math.max(0, Math.min(page.sheet ?? 0, (sheets?.length ?? 0) - 1));
        const sheet = sheets?.[index];
        if (!sheet) return { kind: "blank" };
        return page.kind === "cards" ? { kind: "cardFronts", sheet } : { kind: "cardBacks", sheet };
      }
      case "board": {
        if (!page.board) return { kind: "blank" };
        const sheets = boardsFor(page.board);
        const index = Math.max(0, Math.min(page.sheet ?? 0, (sheets?.length ?? 0) - 1));
        const sheet = sheets?.[index];
        return sheet ? { kind: "board", sheet } : { kind: "blank" };
      }
      case "blank":
        return { kind: "blank" };
      case "solution":
        return {
          kind: "solution",
          puzzle: page.puzzle
            ? puzzleFromSnapshot(page.puzzle)
            : puzzleFromSnapshot({ title: page.title, subtitle: page.subtitle, spec: { title: page.title, subtitle: page.subtitle, rows: 10, cols: 10, words: [], mysteryWords: [], shape: { kind: "rectangle" }, allowReverse: true, allowDiagonals: true, allowSharedLetters: true, seed: 1 } }),
        };
      default:
        return {
          kind: "puzzle",
          puzzle: page.puzzle
            ? puzzleFromSnapshot(page.puzzle)
            : puzzleFromSnapshot({ title: page.title, subtitle: page.subtitle, spec: { title: page.title, subtitle: page.subtitle, rows: 10, cols: 10, words: [], mysteryWords: [], shape: { kind: "rectangle" }, allowReverse: true, allowDiagonals: true, allowSharedLetters: true, seed: 1 } }),
        };
    }
  });
}
