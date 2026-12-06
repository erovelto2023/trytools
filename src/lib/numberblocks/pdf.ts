import type { jsPDF } from "jspdf";
import type { DesignSpec } from "../word-search/types";
import type { NumberBlocksPuzzle } from "./types";
import { numberBlocksLayout, type Rect } from "./layout";
import { wrapClueText } from "../crossword/layout";
import { ANSWER_NOTE } from "./presets";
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

function drawTotal(doc: Doc, design: DesignSpec, rect: Rect, value: number, fontSize: number) {
  const border = hexToRgb(tintColor(design.gridColor, 0.45));
  doc.setFillColor(...(hexToRgb(tintColor(design.gridColor, 0.9)) as [number, number, number]));
  doc.rect(rect.x, rect.y, rect.w, rect.h, "F");
  doc.setDrawColor(border[0], border[1], border[2]);
  doc.setLineWidth(0.012);
  doc.rect(rect.x, rect.y, rect.w, rect.h, "S");

  setInk(doc, design.gridColor);
  setFont(doc, design, fontSize * 72, "bold");
  doc.text(String(value), rect.x + rect.w / 2, rect.y + rect.h / 2 + fontSize * 0.36, {
    align: "center",
    baseline: "alphabetic",
  });
}

/** Draws the number grid, or the completed answer key. */
export function drawNumberBlocksPage(doc: Doc, puzzle: NumberBlocksPuzzle, design: DesignSpec, solution: boolean) {
  const { spec } = puzzle;
  const layout = numberBlocksLayout(puzzle, design, spec.title, spec.subtitle, solution);

  if (layout.header) drawHeaderImage(doc, design, layout.header);

  setInk(doc, design.titleColor);
  setFont(doc, design, layout.titleFontSize * 72, "bold");
  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  wrapClueText(spec.title || "Number Blocks", titleChars)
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

  const border = hexToRgb(tintColor(design.gridColor, 0.45));
  const lineWidth = Math.max(0.008, layout.cell * 0.022);

  layout.cells.forEach((line, row) => {
    line.forEach((rect, column) => {
      doc.setFillColor(255, 255, 255);
      doc.rect(rect.x, rect.y, rect.w, rect.h, "F");
      doc.setDrawColor(border[0], border[1], border[2]);
      doc.setLineWidth(lineWidth);
      doc.rect(rect.x, rect.y, rect.w, rect.h, "S");

      const reveal = solution || puzzle.given[row][column];
      if (!reveal) return;
      setInk(doc, design.gridColor);
      setFont(doc, design, layout.numberFont * 72, solution ? "normal" : "bold");
      doc.text(String(puzzle.grid[row][column]), rect.x + rect.w / 2, rect.y + rect.h / 2 + layout.numberFont * 0.36, {
        align: "center",
        baseline: "alphabetic",
      });
    });
  });

  puzzle.rowSums.forEach((value, row) => drawTotal(doc, design, layout.rowTotals[row], value, layout.totalFont));
  puzzle.colSums.forEach((value, column) => drawTotal(doc, design, layout.colTotals[column], value, layout.totalFont));

  doc.setFillColor(...(hexToRgb(tintColor(design.gridColor, 0.9)) as [number, number, number]));
  doc.rect(layout.corner.x, layout.corner.y, layout.corner.w, layout.corner.h, "F");
  doc.setDrawColor(border[0], border[1], border[2]);
  doc.setLineWidth(0.012);
  doc.rect(layout.corner.x, layout.corner.y, layout.corner.w, layout.corner.h, "S");
  setInk(doc, tintColor(design.gridColor, 0.35));
  setFont(doc, design, layout.totalFont * 72, "normal");
  doc.text("Σ", layout.corner.x + layout.corner.w / 2, layout.corner.y + layout.corner.h / 2 + layout.totalFont * 0.36, {
    align: "center",
    baseline: "alphabetic",
  });

  if (layout.solutionNote) {
    setInk(doc, tintColor(design.gridColor, 0.35));
    setFont(doc, design, layout.solutionNoteFont * 72, "normal");
    doc.text(ANSWER_NOTE, layout.solutionNote.x + layout.solutionNote.w / 2, layout.solutionNote.y + layout.solutionNoteFont, {
      align: "center",
      baseline: "alphabetic",
    });
  }
}
