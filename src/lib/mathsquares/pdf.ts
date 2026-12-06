import type { jsPDF } from "jspdf";
import type { DesignSpec } from "../word-search/types";
import type { MathSquarePuzzle } from "./types";
import { mathSquaresLayout, type Rect } from "./layout";
import { ANSWER_NOTE, operatorGlyph } from "./presets";
import { wrapClueText } from "../crossword/layout";
import { hexToRgb, tintColor } from "../word-search/generator";

type Doc = jsPDF;

function setInk(doc: Doc, hex: string) {
  const [r, g, b] = hexToRgb(hex);
  doc.setTextColor(r, g, b);
  doc.setDrawColor(r, g, b);
}

function setFont(doc: Doc, design: DesignSpec, sizePt: number, style: "normal" | "bold" = "normal") {
  doc.setFont(design.font, style);
  doc.setFontSize(sizePt);
}

function drawHeaderImage(doc: Doc, design: DesignSpec, rect: Rect) {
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

/** Draws a math squares board, or its completed answer key. */
export function drawMathSquaresPage(doc: Doc, puzzle: MathSquarePuzzle, design: DesignSpec, solution: boolean) {
  const { spec } = puzzle;
  const layout = mathSquaresLayout(puzzle, design, spec.title, spec.subtitle, solution);

  if (layout.header) drawHeaderImage(doc, design, layout.header);

  setInk(doc, design.titleColor);
  setFont(doc, design, layout.titleFontSize * 72, "bold");
  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  wrapClueText(spec.title || "Math Squares", titleChars)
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

  if (layout.answerNote) {
    setInk(doc, tintColor(design.gridColor, 0.4));
    setFont(doc, design, layout.answerNoteFontSize * 72, "normal");
    const chars = Math.max(24, Math.floor(layout.answerNote.w / (layout.answerNoteFontSize * 0.5)));
    wrapClueText(ANSWER_NOTE, chars)
      .slice(0, 2)
      .forEach((line, index) => {
        doc.text(
          line,
          layout.answerNote!.x + layout.answerNote!.w / 2,
          layout.answerNote!.y + index * layout.answerNoteFontSize * 1.4,
          { align: "center", baseline: "top" }
        );
      });
  }

  const borderColor = hexToRgb(tintColor(design.gridColor, 0.35));
  const totalFill = hexToRgb(tintColor(design.gridColor, 0.88));
  const numberFont = layout.cell * 0.5;

  puzzle.cells.forEach((line, row) => {
    line.forEach((value, column) => {
      const rect = layout.cells[row][column];
      doc.setFillColor(255, 255, 255);
      doc.rect(rect.x, rect.y, rect.w, rect.h, "F");
      doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
      doc.setLineWidth(0.01);
      doc.rect(rect.x, rect.y, rect.w, rect.h, "S");

      if (!puzzle.given[row][column] && !solution) return;
      setInk(doc, design.gridColor);
      setFont(doc, design, numberFont * 72, puzzle.given[row][column] ? "bold" : "normal");
      doc.text(String(value), rect.x + rect.w / 2, rect.y + rect.h / 2 + numberFont * 0.34, {
        align: "center",
        baseline: "alphabetic",
      });
    });
  });

  layout.rowTotals.forEach((rect, row) => {
    doc.setFillColor(totalFill[0], totalFill[1], totalFill[2]);
    doc.rect(rect.x, rect.y, rect.w, rect.h, "F");
    doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
    doc.rect(rect.x, rect.y, rect.w, rect.h, "S");
    setInk(doc, design.gridColor);
    setFont(doc, design, numberFont * 72, "bold");
    doc.text(String(puzzle.rowTotals[row]), rect.x + rect.w / 2, rect.y + rect.h / 2 + numberFont * 0.34, {
      align: "center",
      baseline: "alphabetic",
    });
  });

  layout.colTotals.forEach((rect, column) => {
    doc.setFillColor(totalFill[0], totalFill[1], totalFill[2]);
    doc.rect(rect.x, rect.y, rect.w, rect.h, "F");
    doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
    doc.rect(rect.x, rect.y, rect.w, rect.h, "S");
    setInk(doc, design.gridColor);
    setFont(doc, design, numberFont * 72, "bold");
    doc.text(String(puzzle.colTotals[column]), rect.x + rect.w / 2, rect.y + rect.h / 2 + numberFont * 0.34, {
      align: "center",
      baseline: "alphabetic",
    });
  });

  setInk(doc, tintColor(design.gridColor, 0.15));
  const operatorFont = Math.min(layout.cell * 0.62, layout.gap * 1.15);
  setFont(doc, design, operatorFont * 72, "bold");

  puzzle.rowOps.forEach((ops, row) => {
    ops.forEach((op, column) => {
      const rect = layout.rowGaps[row][column];
      doc.text(operatorGlyph(op), rect.x + rect.w / 2, rect.y + rect.h / 2 + operatorFont * 0.34, {
        align: "center",
        baseline: "alphabetic",
      });
    });
  });

  puzzle.colOps.forEach((ops, column) => {
    ops.forEach((op, row) => {
      const rect = layout.colGaps[column][row];
      doc.text(operatorGlyph(op), rect.x + rect.w / 2, rect.y + rect.h / 2 + operatorFont * 0.34, {
        align: "center",
        baseline: "alphabetic",
      });
    });
  });
}
