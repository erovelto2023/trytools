import type { jsPDF } from "jspdf";
import type { DesignSpec } from "../word-search/types";
import type { CryptogramPuzzle } from "./types";
import { cryptogramLayout, type Rect } from "./layout";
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

/** Draws the cryptogram, or the answer key with the decoded message and cipher key. */
export function drawCryptogramPage(doc: Doc, puzzle: CryptogramPuzzle, design: DesignSpec, solution: boolean) {
  const { spec } = puzzle;
  const layout = cryptogramLayout(puzzle, design, spec.title, spec.subtitle, solution);

  if (layout.header) drawHeaderImage(doc, design, layout.header);

  setInk(doc, design.titleColor);
  setFont(doc, design, layout.titleFontSize * 72, "bold");
  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  wrapClueText(spec.title || "Cryptogram", titleChars)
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
  layout.cells.forEach((cell) => {
    if (cell.box) {
      if (cell.given) {
        doc.setFillColor(255, 255, 255);
        doc.rect(cell.box.x, cell.box.y, cell.box.w, cell.box.h, "F");
      }
      doc.setDrawColor(border[0], border[1], border[2]);
      doc.setLineWidth(0.008);
      doc.rect(cell.box.x, cell.box.y, cell.box.w, cell.box.h, "S");
    }

    if (cell.cipher) {
      setInk(doc, tintColor(design.gridColor, 0.3));
      setFont(doc, design, layout.cipherFont * 72, "normal");
      doc.text(cell.cipher, cell.x + layout.cellW / 2 - layout.cellGap / 2, cell.y, {
        align: "center",
        baseline: "alphabetic",
      });

      if (cell.given) {
        setInk(doc, design.gridColor);
        setFont(doc, design, layout.boxH * 72 * 0.74, "bold");
        doc.text(cell.char, cell.box!.x + cell.box!.w / 2, cell.box!.y + cell.box!.h * 0.76, {
          align: "center",
          baseline: "alphabetic",
        });
      }
    } else {
      setInk(doc, design.gridColor);
      setFont(doc, design, layout.cipherFont * 72, "normal");
      doc.text(cell.char, cell.x + layout.cellW / 2, cell.y, { align: "center", baseline: "alphabetic" });
    }
  });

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

  if (layout.keyLabel && layout.key) {
    setInk(doc, tintColor(design.gridColor, 0.35));
    setFont(doc, design, layout.key.fontSize * 72, "bold");
    doc.text("Cipher key", layout.keyLabel.x + layout.keyLabel.w / 2, layout.keyLabel.y + layout.key.fontSize, {
      align: "center",
      baseline: "alphabetic",
    });

    setFont(doc, design, layout.key.fontSize * 72, "normal");
    setInk(doc, tintColor(design.gridColor, 0.25));
    layout.key.entries.forEach((entry) => {
      doc.text(`${entry.letter} = ${entry.symbol}`, entry.x, entry.y, { align: "center", baseline: "alphabetic" });
    });
  }
}
