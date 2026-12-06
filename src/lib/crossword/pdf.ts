import type { jsPDF } from "jspdf";
import type { DesignSpec } from "../word-search/types";
import type { CrosswordPuzzle } from "./types";
import { crosswordLayout, wrapClueText } from "./layout";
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

/** Draws a crossword puzzle page (or its answer key) into an existing jsPDF doc. */
export function drawCrosswordPage(
  doc: Doc,
  puzzle: CrosswordPuzzle,
  design: DesignSpec,
  solution: boolean
) {
  const { spec } = puzzle;
  const layout = crosswordLayout(puzzle, design, spec.title, spec.subtitle);

  if (layout.header) drawHeaderImage(doc, design, layout.header);

  setInk(doc, design.titleColor);
  setFont(doc, design, layout.titleFontSize * 72, "bold");
  const titleLines = wrapClueText(
    spec.title || "Crossword",
    Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)))
  );
  titleLines.slice(0, 3).forEach((line, index) => {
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
    const lines = wrapClueText(
      design.instructionsText,
      Math.max(20, Math.floor(layout.instructions.w / (layout.instructionFontSize * 0.52)))
    );
    lines.slice(0, 2).forEach((line, index) => {
      doc.text(line, layout.instructions!.x + layout.instructions!.w / 2, layout.instructions!.y + index * layout.instructionFontSize * 1.45, {
        align: "center",
        baseline: "top",
      });
    });
  }

  const cell = layout.cell;
  const numbered = puzzle.placements.length > 0;
  const borderColor = hexToRgb(tintColor(design.gridColor, 0.35));
  doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
  doc.setLineWidth(0.012);

  for (let row = 0; row < puzzle.rows; row += 1) {
    for (let col = 0; col < puzzle.cols; col += 1) {
      const cellData = puzzle.cells[row][col];
      if (!cellData.letter) continue;

      const x = layout.grid.x + col * cell;
      const y = layout.grid.y + row * cell;

      doc.setFillColor(255, 255, 255);
      doc.rect(x, y, cell, cell, "F");
      doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
      doc.rect(x, y, cell, cell, "S");

      if (numbered && cellData.number) {
        setInk(doc, tintColor(design.gridColor, 0.1));
        setFont(doc, design, Math.max(4.5, cell * 72 * 0.3), "normal");
        doc.text(String(cellData.number), x + cell * 0.09, y + cell * 0.08, { baseline: "top" });
      }

      if (solution) {
        setInk(doc, design.gridColor);
        setFont(doc, design, Math.max(5, cell * 72 * 0.58), "bold");
        doc.text(cellData.letter, x + cell / 2, y + cell / 2 + cell * 0.02, {
          align: "center",
          baseline: "middle",
        });
      }
    }
  }

  if (!layout.clues) return;

  const drawClues = (
    entries: ReturnType<typeof crosswordLayout>["across"],
    rect: { x: number; y: number; w: number; h: number },
    heading: string
  ) => {
    setInk(doc, design.titleColor);
    setFont(doc, design, layout.clueHeadingSize * 72, "bold");
    doc.text(heading, rect.x, rect.y, { baseline: "top" });

    doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
    doc.setLineWidth(0.008);
    doc.line(rect.x, rect.y + layout.clueHeadingSize * 1.15, rect.x + rect.w, rect.y + layout.clueHeadingSize * 1.15);

    let y = rect.y + layout.clueHeadingSize * 1.55;
    for (const entry of entries) {
      if (y + layout.clueLineHeight > rect.y + rect.h + 0.02) break;
      setInk(doc, design.gridColor);
      setFont(doc, design, layout.clueFontSize * 72, "normal");
      for (const line of entry.lines) {
        if (y + layout.clueLineHeight > rect.y + rect.h + 0.02) break;
        doc.text(line, rect.x, y, { baseline: "top" });
        y += layout.clueLineHeight;
      }
      y += layout.clueFontSize * 0.34;
    }
  };

  drawClues(layout.across, layout.clues.across, "ACROSS");
  drawClues(layout.down, layout.clues.down, "DOWN");
}
