import type { jsPDF } from "jspdf";
import type { DesignSpec } from "../word-search/types";
import type { LetterTilesPuzzle } from "./types";
import { letterTilesLayout, type Rect } from "./layout";
import { wrapClueText } from "../crossword/layout";
import { hexToRgb, tintColor } from "../word-search/generator";

type Doc = jsPDF;

export const ANSWER_CAPTION = "Write your answer in the blank tiles:";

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

/** Draws the scrambled tiles, or the answer key with tiles in order. */
export function drawLetterTilesPage(doc: Doc, puzzle: LetterTilesPuzzle, design: DesignSpec, solution: boolean) {
  const { spec } = puzzle;
  const layout = letterTilesLayout(puzzle, design, spec.title, spec.subtitle, solution);

  if (layout.header) drawHeaderImage(doc, design, layout.header);

  setInk(doc, design.titleColor);
  setFont(doc, design, layout.titleFontSize * 72, "bold");
  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  wrapClueText(spec.title || "Letter Tiles", titleChars)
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

  const border = hexToRgb(tintColor(design.gridColor, 0.4));
  const letters = solution ? puzzle.tiles : puzzle.order.map((index) => puzzle.tiles[index]);
  const fontPt = layout.font * 72;

  layout.tiles.forEach((rect, tileIndex) => {
    doc.setFillColor(255, 255, 255);
    doc.rect(rect.x, rect.y, rect.w, rect.h, "F");
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.012);
    doc.rect(rect.x, rect.y, rect.w, rect.h, "S");

    const text = letters[tileIndex] ?? "";
    setInk(doc, design.gridColor);
    setFont(doc, design, fontPt, "normal");
    Array.from(text).forEach((char, charIndex) => {
      if (char === " ") return;
      doc.text(char, rect.x + layout.padX + (charIndex + 0.5) * layout.charW, rect.y + rect.h / 2 + layout.font * 0.24, {
        align: "center",
        baseline: "alphabetic",
      });
    });
  });

  if (layout.answerTiles && layout.answerCaption) {
    setInk(doc, tintColor(design.gridColor, 0.4));
    setFont(doc, design, layout.answerCaptionFontSize * 72, "normal");
    doc.text(
      ANSWER_CAPTION,
      layout.answerCaption.x + layout.answerCaption.w / 2,
      layout.answerCaption.y + layout.answerCaptionFontSize * 0.95,
      { align: "center", baseline: "alphabetic" }
    );

    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.008);
    layout.answerTiles.forEach((rect) => {
      doc.rect(rect.x, rect.y, rect.w, rect.h, "S");
    });
  }

  if (layout.phrase) {
    setInk(doc, tintColor(design.gridColor, 0.15));
    setFont(doc, design, layout.phraseFontSize * 72, "bold");
    const chars = Math.max(16, Math.floor(layout.phrase.w / (layout.phraseFontSize * 0.5)));
    wrapClueText(puzzle.phrase, chars).forEach((line, index) => {
      doc.text(
        line,
        layout.phrase!.x + layout.phrase!.w / 2,
        layout.phrase!.y + index * layout.phraseFontSize * 1.5 + layout.phraseFontSize * 0.95,
        { align: "center", baseline: "alphabetic" }
      );
    });
  }
}
