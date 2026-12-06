import type { jsPDF } from "jspdf";
import type { DesignSpec } from "../word-search/types";
import type { FallenPuzzle } from "./types";
import { fallenLayout } from "./layout";
import { wrapClueText } from "../crossword/layout";
import { hexToRgb, tintColor } from "../word-search/generator";

type Doc = jsPDF;

const GAP_FILL = "#111111";

function setInk(doc: Doc, hex: string) {
  const [r, g, b] = hexToRgb(hex);
  doc.setTextColor(r, g, b);
  doc.setDrawColor(r, g, b);
}

function setFont(doc: Doc, design: DesignSpec, sizePt: number, style: "normal" | "bold" = "normal") {
  doc.setFont(design.font, style);
  doc.setFontSize(sizePt);
}

function drawHeaderImage(doc: Doc, design: DesignSpec, rect: { x: number; y: number; w: number; h: number }) {
  if (!design.headerImage) return;
  try {
    const props = doc.getImageProperties(design.headerImage);
    const scale = Math.min(rect.w / props.width, rect.h / props.height);
    const width = props.width * scale;
    const height = props.height * scale;
    doc.addImage(
      design.headerImage,
      design.headerImage.startsWith("data:image/png") ? "PNG" : "JPEG",
      rect.x + (rect.w - width) / 2,
      rect.y + (rect.h - height) / 2,
      width,
      height
    );
  } catch {
    // A broken upload should never stop the page.
  }
}

/** Draws a fallen phrase billboard, or its completed answer key. */
export function drawFallenPage(doc: Doc, puzzle: FallenPuzzle, design: DesignSpec, solution: boolean) {
  const { spec } = puzzle;
  const layout = fallenLayout(puzzle, design, spec.title, spec.subtitle, solution);
  const borderColor = hexToRgb(tintColor(design.gridColor, 0.35));

  if (layout.header) drawHeaderImage(doc, design, layout.header);

  setInk(doc, design.titleColor);
  setFont(doc, design, layout.titleFontSize * 72, "bold");
  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  wrapClueText(spec.title || "Fallen Phrase", titleChars)
    .slice(0, 3)
    .forEach((line, index) => {
      doc.text(line, layout.title.x + layout.title.w / 2, layout.title.y + index * layout.titleFontSize * 1.18, {
        align: "center",
        baseline: "top",
      });
    });

  if (layout.subtitle && spec.subtitle.trim()) {
    setFont(doc, design, layout.subtitleFontSize * 72, "normal");
    doc.text(spec.subtitle, layout.subtitle.x + layout.subtitle.w / 2, layout.subtitle.y, {
      align: "center",
      baseline: "top",
    });
  }

  if (layout.instructions) {
    setInk(doc, tintColor(design.gridColor, 0.35));
    setFont(doc, design, layout.instructionFontSize * 72, "normal");
    const chars = Math.max(20, Math.floor(layout.instructions.w / (layout.instructionFontSize * 0.52)));
    wrapClueText(design.instructionsText, chars)
      .slice(0, 2)
      .forEach((line, index) => {
        doc.text(
          line,
          layout.instructions!.x + layout.instructions!.w / 2,
          layout.instructions!.y + index * layout.instructionFontSize * 1.45,
          { align: "center", baseline: "top" }
        );
      });
  }

  const { grid } = layout;
  const cell = grid.cell;

  puzzle.cells.forEach((cellData) => {
    const x = grid.x + cellData.column * cell;
    const y = grid.y + cellData.row * cell;

    // Spaces print as solid black squares, the usual fallen-phrase convention,
    // so a word break can never be mistaken for the end of a row.
    if (cellData.kind === "space") {
      const [r, g, b] = hexToRgb(GAP_FILL);
      doc.setFillColor(r, g, b);
      doc.rect(x, y, cell, cell, "F");
      return;
    }
    // Row-end padding keeps the board rectangular without looking like a slot.
    if (cellData.kind === "empty") {
      const [r, g, b] = hexToRgb(tintColor(design.gridColor, 0.95));
      doc.setFillColor(r, g, b);
      doc.rect(x, y, cell, cell, "F");
      return;
    }

    doc.setFillColor(255, 255, 255);
    doc.rect(x, y, cell, cell, "F");
    doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
    doc.setLineWidth(0.01);
    doc.rect(x, y, cell, cell, "S");

    const print = cellData.kind === "punct" || cellData.revealed || solution;
    if (!print) return;

    setInk(doc, cellData.kind === "punct" ? tintColor(design.gridColor, 0.25) : design.gridColor);
    setFont(doc, design, cell * 72 * 0.52, cellData.revealed || solution ? "bold" : "normal");
    doc.text(cellData.char, x + cell / 2, y + cell * 0.72, {
      align: "center",
      baseline: "alphabetic",
    });
  });

  layout.piles.forEach((pile) => {
    setInk(doc, tintColor(design.gridColor, 0.2));
    setFont(doc, design, pile.fontSize * 72, "normal");
    pile.letters.forEach((letter, index) => {
      doc.text(letter, pile.centerX, pile.top + index * pile.lineHeight, {
        align: "center",
        baseline: "alphabetic",
      });
    });
  });
}
