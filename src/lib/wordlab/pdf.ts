import type { jsPDF } from "jspdf";
import type { DesignSpec } from "../word-search/types";
import type { LabPage, LabShape, LabTone } from "./types";
import { labLayout, type PlacedBlock, type PlacedLine, type Rect } from "./layout";
import { hexToRgb, tintColor } from "../word-search/generator";

type Doc = jsPDF;

function setInk(doc: Doc, hex: string) {
  const [r, g, b] = hexToRgb(hex);
  doc.setTextColor(r, g, b);
  doc.setDrawColor(r, g, b);
}

function setFont(doc: Doc, design: DesignSpec, sizePt: number, style: "normal" | "bold" = "normal") {
  doc.setFont(design.font, style);
  doc.setFontSize(Math.max(4, sizePt));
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

function drawLine(doc: Doc, line: PlacedLine, design: DesignSpec) {
  setFont(doc, design, line.size * 72, line.bold ? "bold" : "normal");
  doc.text(line.text, line.x, line.y, {
    align: line.align === "center" ? "center" : "left",
    baseline: "alphabetic",
  });
}

function drawTable(doc: Doc, block: Extract<PlacedBlock, { type: "table" }>, design: DesignSpec) {
  const border = hexToRgb(tintColor(design.gridColor, 0.55));

  if (block.header) {
    setInk(doc, tintColor(design.gridColor, 0.2));
    block.header.cells.forEach((cell) => {
      cell.lines.forEach((line) => drawLine(doc, line, design));
    });
    const y = block.y + block.header.height;
    const last = block.header.cells[block.header.cells.length - 1];
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.008);
    if (last) doc.line(block.x, y, last.x + last.w, y);
  }

  setInk(doc, design.gridColor);
  block.rows.forEach((row) => {
    row.cells.forEach((cell, index) => {
      if (row.blanks[index]) {
        doc.setDrawColor(border[0], border[1], border[2]);
        doc.setLineWidth(0.006);
        doc.line(cell.x + 0.03, row.y + row.h - 0.04, cell.x + cell.w - 0.03, row.y + row.h - 0.04);
      } else {
        cell.lines.forEach((line) => drawLine(doc, line, design));
      }
    });
  });
}

function toneColor(design: DesignSpec, tone: LabTone | undefined): [number, number, number] | null {
  if (!tone || tone === "none") return null;
  if (tone === "ink") return hexToRgb(design.gridColor) as [number, number, number];
  if (tone === "accent") return hexToRgb(design.titleColor) as [number, number, number];
  if (tone === "white") return [255, 255, 255];
  return hexToRgb(tintColor(design.gridColor, tone === "light" ? 0.85 : 0.55)) as [number, number, number];
}

function drawFigure(doc: Doc, block: Extract<PlacedBlock, { type: "figure" }>, design: DesignSpec) {
  const { rect } = block;
  const sx = rect.w / 100;
  const sy = rect.h / 100;
  const unit = Math.min(sx, sy);

  block.shapes.forEach((shape) => {
    if (shape.kind === "rect") {
      const fill = toneColor(design, shape.fill);
      const stroke = toneColor(design, shape.stroke);
      const x = rect.x + shape.x * sx;
      const y = rect.y + shape.y * sy;
      const w = shape.w * sx;
      const h = shape.h * sy;
      /* Match the preview: rounded corners use one scale for both radii. */
      const radius = shape.rx ? Math.min(shape.rx * unit, w / 2, h / 2) : 0;
      if (fill) {
        doc.setFillColor(...fill);
        if (radius > 0) doc.roundedRect(x, y, w, h, radius, radius, "F");
        else doc.rect(x, y, w, h, "F");
      }
      if (stroke) {
        doc.setDrawColor(...stroke);
        doc.setLineWidth(Math.max(0.004, (shape.width ?? 1) * unit));
        if (radius > 0) doc.roundedRect(x, y, w, h, radius, radius, "S");
        else doc.rect(x, y, w, h, "S");
      }
    } else if (shape.kind === "circle") {
      const fill = toneColor(design, shape.fill);
      const stroke = toneColor(design, shape.stroke);
      const cx = rect.x + shape.cx * sx;
      const cy = rect.y + shape.cy * sy;
      /* Use one scale for the radius so circles stay round in wide or tall figures. */
      const radius = shape.r * unit;
      if (fill) {
        doc.setFillColor(...fill);
        doc.ellipse(cx, cy, radius, radius, "F");
      }
      if (stroke) {
        doc.setDrawColor(...stroke);
        doc.setLineWidth(Math.max(0.004, (shape.width ?? 1) * unit));
        doc.ellipse(cx, cy, radius, radius, "S");
      }
    } else if (shape.kind === "line") {
      const stroke = toneColor(design, shape.stroke ?? "ink");
      if (!stroke) return;
      doc.setDrawColor(...stroke);
      doc.setLineWidth(Math.max(0.004, (shape.width ?? 1) * unit));
      doc.line(rect.x + shape.x1 * sx, rect.y + shape.y1 * sy, rect.x + shape.x2 * sx, rect.y + shape.y2 * sy);
    } else if (shape.kind === "polygon") {
      if (shape.points.length < 3) return;
      const points = shape.points.map(([x, y]) => [rect.x + x * sx, rect.y + y * sy] as [number, number]);
      const fill = toneColor(design, shape.fill);
      const stroke = toneColor(design, shape.stroke);
      const deltas = points.slice(1).map((point, index) => [point[0] - points[index][0], point[1] - points[index][1]] as [number, number]);
      if (fill) {
        doc.setFillColor(...fill);
        doc.lines(deltas, points[0][0], points[0][1], [1, 1], "F", true);
      }
      if (stroke) {
        doc.setDrawColor(...stroke);
        doc.setLineWidth(Math.max(0.004, (shape.width ?? 1) * unit));
        doc.lines(deltas, points[0][0], points[0][1], [1, 1], "S", true);
      }
    } else {
      const color = toneColor(design, shape.tone ?? "ink");
      if (!color) return;
      setInk(doc, `#${color.map((value) => value.toString(16).padStart(2, "0")).join("")}`);
      setFont(doc, design, Math.max(4, (shape.size ?? 4) * unit * 72), shape.bold ? "bold" : "normal");
      doc.text(shape.text, rect.x + shape.x * sx, rect.y + shape.y * sy, {
        align: shape.align === "center" ? "center" : shape.align === "right" ? "right" : "left",
        baseline: "middle",
      });
    }
  });
}

function drawGrid(doc: Doc, block: Extract<PlacedBlock, { type: "grid" }>, design: DesignSpec) {
  const border = hexToRgb(tintColor(design.gridColor, 0.45));
  const cols = Math.max(...block.rows.map((row) => row.length), 1);
  const thick = block.thickEvery && block.thickEvery > 0 ? block.thickEvery : 0;

  block.rows.forEach((row, rowIndex) => {
    row.forEach((cell, columnIndex) => {
      const { rect } = cell;
      if (cell.style === "shaded") {
        doc.setFillColor(...(hexToRgb(tintColor(design.gridColor, 0.85)) as [number, number, number]));
        doc.rect(rect.x, rect.y, rect.w, rect.h, "F");
      }
      doc.setDrawColor(border[0], border[1], border[2]);
      const isThick = thick > 0 && (rowIndex % thick === 0 || columnIndex % thick === 0);
      doc.setLineWidth(isThick ? 0.028 : 0.01);
      doc.rect(rect.x, rect.y, rect.w, rect.h, "S");

      if (cell.style === "circle") {
        doc.setDrawColor(...(hexToRgb(design.gridColor) as [number, number, number]));
        doc.setLineWidth(0.015);
        const radius = Math.min(rect.w, rect.h) * 0.36;
        doc.ellipse(rect.x + rect.w / 2, rect.y + rect.h / 2, radius, radius, "S");
      }

      setInk(doc, design.gridColor);
      if (cell.text) {
        setFont(doc, design, cell.size * 72, "normal");
        doc.text(cell.text, rect.x + rect.w / 2, rect.y + rect.h / 2 + cell.size * 0.36, {
          align: "center",
          baseline: "alphabetic",
        });
      }
      if (cell.sub) {
        setInk(doc, tintColor(design.gridColor, 0.3));
        setFont(doc, design, (cell.subSize ?? cell.size * 0.5) * 72, "normal");
        doc.text(cell.sub, rect.x + block.cell * 0.08, rect.y + block.cell * 0.24, {
          align: "left",
          baseline: "alphabetic",
        });
      }
    });
  });

  if (thick > 0) {
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.028);
    for (let row = 0; row <= block.rows.length; row += thick) {
      const y = block.y + row * block.cell;
      doc.line(block.x, y, block.x + cols * block.cell, y);
    }
    for (let column = 0; column <= cols; column += thick) {
      const x = block.x + column * block.cell;
      doc.line(x, block.y, x, block.y + block.rows.length * block.cell);
    }
  }
}

function drawBlock(doc: Doc, block: PlacedBlock, design: DesignSpec) {
  if (block.type === "text") {
    setInk(doc, design.gridColor);
    block.lines.forEach((line) => drawLine(doc, line, design));
    return;
  }
  if (block.type === "bank") {
    const border = hexToRgb(tintColor(design.gridColor, 0.55));
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.01);
    doc.rect(block.rect.x, block.rect.y, block.rect.w, block.rect.h, "S");
    setInk(doc, design.gridColor);
    if (block.title) {
      setFont(doc, design, block.title.size * 72, "bold");
      doc.text(block.title.text, block.title.x, block.title.y, { baseline: "alphabetic" });
    }
    block.lines.forEach((line) => drawLine(doc, line, design));
    return;
  }
  if (block.type === "grid") {
    drawGrid(doc, block, design);
    return;
  }
  if (block.type === "table") {
    drawTable(doc, block, design);
  }
  if (block.type === "figure") {
    drawFigure(doc, block, design);
  }
}

/** Draws a Word Lab worksheet, or its answer key. */
export function drawLabPage(doc: Doc, page: LabPage, design: DesignSpec, solution: boolean) {
  const layout = labLayout(page, design, solution);

  if (layout.header) drawHeaderImage(doc, design, layout.header);

  setInk(doc, design.titleColor);
  setFont(doc, design, layout.titleFontSize * 72, "bold");
  layout.titleLines.forEach((line, index) => {
    doc.text(line, layout.title.x + layout.title.w / 2, layout.title.y + index * layout.titleFontSize * 1.18, {
      align: "center",
      baseline: "top",
    });
  });

  if (layout.subtitle) {
    setFont(doc, design, layout.subtitleFontSize * 72, "normal");
    layout.subtitleLines.forEach((line, index) => {
      doc.text(line, layout.subtitle!.x + layout.subtitle!.w / 2, layout.subtitle!.y + index * layout.subtitleFontSize * 1.35, {
        align: "center",
        baseline: "top",
      });
    });
  }

  if (layout.note) {
    setInk(doc, tintColor(design.gridColor, 0.3));
    setFont(doc, design, layout.noteFontSize * 72, "bold");
    layout.noteLines.forEach((line, index) => {
      doc.text(line, layout.note!.x + layout.note!.w / 2, layout.note!.y + layout.noteFontSize + index * layout.noteFontSize * 1.45, {
        align: "center",
        baseline: "alphabetic",
      });
    });
  }

  if (layout.instructions) {
    setInk(doc, tintColor(design.gridColor, 0.35));
    setFont(doc, design, layout.instructionFontSize * 72, "normal");
    layout.instructionLines.forEach((line, index) => {
      doc.text(
        line,
        layout.instructions!.x + layout.instructions!.w / 2,
        layout.instructions!.y + index * layout.instructionFontSize * 1.45,
        { align: "center", baseline: "top" }
      );
    });
  }

  layout.blocks.forEach((block) => drawBlock(doc, block, design));
}
