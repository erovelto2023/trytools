import type { jsPDF } from "jspdf";
import type { DesignSpec } from "../word-search/types";
import type { DoublePuzzle } from "./types";
import { doubleLayout } from "./layout";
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

/** Draws a double puzzle page, or its answer key, into an existing jsPDF doc. */
export function drawDoublePage(doc: Doc, puzzle: DoublePuzzle, design: DesignSpec, solution: boolean) {
  const { spec } = puzzle;
  const layout = doubleLayout(puzzle, design, spec.title, spec.subtitle);
  const borderColor = hexToRgb(tintColor(design.gridColor, 0.35));

  if (layout.header) drawHeaderImage(doc, design, layout.header);

  setInk(doc, design.titleColor);
  setFont(doc, design, layout.titleFontSize * 72, "bold");
  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  wrapClueText(spec.title || "Double Puzzle", titleChars)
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

  // Scrambled (or solved) words with the circled key letter and its blank number.
  layout.entries.forEach((entry) => {
    const text = solution ? entry.word.answer : entry.word.scrambled;
    const highlight = solution ? entry.answerKeyIndex : entry.keyIndex;
    const advance = entry.wordFontSize * 0.66 + entry.wordFontSize * 0.16;
    const baseline = entry.y + entry.wordFontSize * 1.02;

    setInk(doc, design.gridColor);
    setFont(doc, design, entry.wordFontSize * 72, "normal");
    for (let index = 0; index < text.length; index += 1) {
      doc.text(text[index], entry.x + 0.05 + index * advance, baseline, { baseline: "alphabetic" });
    }

    if (highlight >= 0 && entry.word.keyLetter) {
      const centreX = entry.x + 0.05 + highlight * advance + entry.wordFontSize * 0.32;
      const centreY = baseline - entry.wordFontSize * 0.37;
      const rx = entry.wordFontSize * 0.5;
      const ry = entry.wordFontSize * 0.56;

      doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
      doc.setLineWidth(0.01);
      doc.ellipse(centreX, centreY, rx, ry, "S");

      if (entry.word.slot !== null) {
        setInk(doc, design.titleColor);
        setFont(doc, design, entry.clueFontSize * 0.86 * 72, "bold");
        doc.text(String(entry.word.slot), centreX, centreY - ry - entry.clueFontSize * 0.5, {
          align: "center",
          baseline: "alphabetic",
        });
      }
    }

    if (entry.clueLines.length > 0) {
      setInk(doc, tintColor(design.gridColor, 0.3));
      setFont(doc, design, entry.clueFontSize * 72, "normal");
      entry.clueLines.forEach((line, index) => {
        doc.text(line, entry.x + 0.05, entry.y + entry.wordFontSize * 1.7 + index * entry.clueFontSize * 1.3, {
          baseline: "top",
        });
      });
    }
  });

  if (!layout.phrase) return;

  const phrase = layout.phrase;
  setInk(doc, design.titleColor);
  setFont(doc, design, phrase.headingSize * 72, "bold");
  doc.text("FINAL PHRASE", phrase.rect.x, phrase.rect.y, { baseline: "top" });

  setInk(doc, tintColor(design.gridColor, 0.35));
  setFont(doc, design, phrase.headingSize * 0.62 * 72, "normal");
  doc.text(
    "Write the circled letters in the numbered blanks.",
    phrase.rect.x,
    phrase.rect.y + phrase.headingSize * 1.15,
    { baseline: "top" }
  );

  doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
  doc.setLineWidth(0.012);

  phrase.rows.forEach((row) => {
    row.blanks.forEach((blank) => {
      doc.rect(blank.x, blank.y + blank.size * 0.36, blank.size, blank.size, "S");

      setInk(doc, tintColor(design.gridColor, 0.2));
      setFont(doc, design, phrase.numberSize * 72, "normal");
      doc.text(String(blank.number), blank.x + 0.015, blank.y + blank.size * 0.32, { baseline: "alphabetic" });

      if (solution) {
        setInk(doc, design.gridColor);
        setFont(doc, design, blank.size * 0.55 * 72, "bold");
        doc.text(blank.letter, blank.x + blank.size / 2, blank.y + blank.size * 0.36 + blank.size * 0.72, {
          align: "center",
          baseline: "alphabetic",
        });
      }
    });
  });
}
