import type { jsPDF } from "jspdf";
import type { DesignSpec } from "../word-search/types";
import type { LabShape, LabTone } from "../wordlab/types";
import { hexToRgb, tintColor } from "../word-search/generator";
import { pageSizeFor } from "../word-search/layout";
import type { CardDeckPages, CardOp, CardSheet, CardTone } from "./types";

type Doc = jsPDF;

function tone(design: DesignSpec, value: CardTone | undefined): [number, number, number] | null {
  if (!value || value === "none") return null;
  if (value === "ink") return hexToRgb(design.gridColor) as [number, number, number];
  if (value === "accent") return hexToRgb(design.titleColor) as [number, number, number];
  if (value === "white") return [255, 255, 255];
  if (value === "soft") return hexToRgb(tintColor(design.gridColor, 0.25)) as [number, number, number];
  if (value === "line") return hexToRgb(tintColor(design.gridColor, 0.6)) as [number, number, number];
  return hexToRgb(tintColor(design.gridColor, 0.9)) as [number, number, number];
}

function shapeTone(design: DesignSpec, value: LabTone | undefined): [number, number, number] | null {
  if (!value || value === "none") return null;
  if (value === "ink") return hexToRgb(design.gridColor) as [number, number, number];
  if (value === "accent") return hexToRgb(design.titleColor) as [number, number, number];
  if (value === "white") return [255, 255, 255];
  return hexToRgb(tintColor(design.gridColor, value === "light" ? 0.85 : 0.55)) as [number, number, number];
}

export function drawCardShapes(doc: Doc, shapes: LabShape[], rect: { x: number; y: number; w: number; h: number }, design: DesignSpec) {
  const sx = rect.w / 100;
  const sy = rect.h / 100;
  const unit = Math.min(sx, sy);
  shapes.forEach((shape) => {
    if (shape.kind === "rect") {
      const fill = shapeTone(design, shape.fill);
      const stroke = shapeTone(design, shape.stroke);
      if (fill) {
        doc.setFillColor(fill[0], fill[1], fill[2]);
        if (shape.rx) doc.roundedRect(rect.x + shape.x * sx, rect.y + shape.y * sy, shape.w * sx, shape.h * sy, shape.rx * unit, shape.rx * unit, "F");
        else doc.rect(rect.x + shape.x * sx, rect.y + shape.y * sy, shape.w * sx, shape.h * sy, "F");
      }
      if (stroke) {
        doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
        doc.setLineWidth(Math.max(0.003, (shape.width ?? 1) * unit));
        doc.rect(rect.x + shape.x * sx, rect.y + shape.y * sy, shape.w * sx, shape.h * sy, "S");
      }
      return;
    }
    if (shape.kind === "circle") {
      const fill = shapeTone(design, shape.fill);
      const stroke = shapeTone(design, shape.stroke);
      if (fill) {
        doc.setFillColor(fill[0], fill[1], fill[2]);
        doc.ellipse(rect.x + shape.cx * sx, rect.y + shape.cy * sy, shape.r * sx, shape.r * sy, "F");
      }
      if (stroke) {
        doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
        doc.setLineWidth(Math.max(0.003, (shape.width ?? 1) * unit));
        doc.ellipse(rect.x + shape.cx * sx, rect.y + shape.cy * sy, shape.r * sx, shape.r * sy, "S");
      }
      return;
    }
    if (shape.kind === "line") {
      const stroke = shapeTone(design, shape.stroke ?? "ink");
      if (!stroke) return;
      doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
      doc.setLineWidth(Math.max(0.003, (shape.width ?? 1) * unit));
      doc.line(rect.x + shape.x1 * sx, rect.y + shape.y1 * sy, rect.x + shape.x2 * sx, rect.y + shape.y2 * sy);
      return;
    }
    if (shape.kind === "polygon") {
      if (shape.points.length < 3) return;
      const points = shape.points.map(([x, y]) => [rect.x + x * sx, rect.y + y * sy] as [number, number]);
      const deltas = points.slice(1).map((point, index) => [point[0] - points[index][0], point[1] - points[index][1]] as [number, number]);
      const fill = shapeTone(design, shape.fill);
      const stroke = shapeTone(design, shape.stroke);
      if (fill) {
        doc.setFillColor(fill[0], fill[1], fill[2]);
        doc.lines(deltas, points[0][0], points[0][1], [1, 1], "F", true);
      }
      if (stroke) {
        doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
        doc.setLineWidth(Math.max(0.003, (shape.width ?? 1) * unit));
        doc.lines(deltas, points[0][0], points[0][1], [1, 1], "S", true);
      }
      return;
    }
    const color = shapeTone(design, shape.tone ?? "ink");
    if (!color) return;
    doc.setTextColor(color[0], color[1], color[2]);
    doc.setFont(design.font, shape.bold ? "bold" : "normal");
    doc.setFontSize(Math.max(4, (shape.size ?? 4) * unit * 72));
    doc.text(shape.text, rect.x + shape.x * sx, rect.y + shape.y * sy, {
      align: shape.align === "center" ? "center" : shape.align === "right" ? "right" : "left",
      baseline: "middle",
    });
  });
}

function drawOp(doc: Doc, op: CardOp, design: DesignSpec) {
  if (op.kind === "text") {
    const color = tone(design, op.tone ?? "ink");
    if (!color) return;
    doc.setTextColor(color[0], color[1], color[2]);
    doc.setFont(design.font, op.bold ? (op.italic ? "bolditalic" : "bold") : op.italic ? "italic" : "normal");
    doc.setFontSize(Math.max(4, op.size * 72));
    doc.text(op.text, op.x, op.y, {
      align: op.align ?? "left",
      baseline: "alphabetic",
      angle: op.rotate ? -op.rotate : 0,
    });
    return;
  }
  if (op.kind === "rect") {
    const fill = tone(design, op.fill);
    const stroke = tone(design, op.stroke);
    if (fill) {
      doc.setFillColor(fill[0], fill[1], fill[2]);
    }
    if (stroke) {
      doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
      doc.setLineWidth(Math.max(0.003, op.width ?? 0.008));
    }
    if (!fill && !stroke) return;
    const mode = fill && stroke ? "FD" : fill ? "F" : "S";
    if (op.rx) {
      doc.roundedRect(op.x, op.y, op.w, op.h, op.rx, op.rx, mode);
    } else {
      doc.rect(op.x, op.y, op.w, op.h, mode);
    }
    return;
  }
  if (op.kind === "line") {
    const color = tone(design, op.tone ?? "ink");
    if (!color) return;
    doc.setDrawColor(color[0], color[1], color[2]);
    doc.setLineWidth(Math.max(0.003, op.width ?? 0.008));
    if (op.dash) doc.setLineDashPattern(op.dash.map((value) => value * 72), 0);
    doc.line(op.x1, op.y1, op.x2, op.y2);
    if (op.dash) doc.setLineDashPattern([], 0);
    return;
  }
  if (op.kind === "circle") {
    const fill = tone(design, op.fill);
    const stroke = tone(design, op.stroke);
    if (fill) {
      doc.setFillColor(fill[0], fill[1], fill[2]);
    }
    if (stroke) {
      doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
      doc.setLineWidth(Math.max(0.003, op.width ?? 0.008));
    }
    if (!fill && !stroke) return;
    doc.ellipse(op.cx, op.cy, op.r, op.r, fill && stroke ? "FD" : fill ? "F" : "S");
    return;
  }
  if (op.kind === "polygon") {
    if (op.points.length < 3) return;
    const fill = tone(design, op.fill);
    const stroke = tone(design, op.stroke);
    const deltas = op.points.slice(1).map((point, index) => [point[0] - op.points[index][0], point[1] - op.points[index][1]] as [number, number]);
    if (fill) {
      doc.setFillColor(fill[0], fill[1], fill[2]);
      doc.lines(deltas, op.points[0][0], op.points[0][1], [1, 1], "F", true);
    }
    if (stroke) {
      doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
      doc.setLineWidth(Math.max(0.003, op.width ?? 0.008));
      doc.lines(deltas, op.points[0][0], op.points[0][1], [1, 1], "S", true);
    }
    return;
  }
  drawCardShapes(doc, op.shapes, op.rect, design);
}

export type CardOpsPage = { pageW: number; pageH: number; ops: CardOp[] };

/** Draws any ops page; boards share this renderer with card sheets. */
export function drawCardOpsPage(doc: Doc, page: CardOpsPage, design: DesignSpec, withBackground = true) {
  if (withBackground) {
    const background = hexToRgb(design.background);
    doc.setFillColor(background[0], background[1], background[2]);
    doc.rect(0, 0, page.pageW, page.pageH, "F");
  }
  page.ops.forEach((op) => drawOp(doc, op, design));
}

export function drawCardSheet(doc: Doc, sheet: CardSheet, design: DesignSpec, withBackground = true) {
  drawCardOpsPage(doc, sheet, design, withBackground);
}

async function buildDocument(job: { pages: CardSheet[]; design: DesignSpec; title: string }): Promise<Doc> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const { width, height } = pageSizeFor(job.design);
  const doc = new JsPdf({
    unit: "in",
    format: [width, height],
    orientation: width > height ? "landscape" : "portrait",
    compress: true,
  });
  doc.setProperties({ title: job.title || "Card deck", creator: "TryTools" });
  job.pages.forEach((sheet, index) => {
    if (index > 0) doc.addPage([width, height], width > height ? "landscape" : "portrait");
    drawCardSheet(doc, sheet, job.design);
  });
  return doc;
}

export async function downloadCardPdf(job: { deck: CardDeckPages; design: DesignSpec; title: string; fileName: string }): Promise<void> {
  const pages = [...job.deck.fronts, ...job.deck.backs];
  const doc = await buildDocument({ pages, design: job.design, title: job.title });
  doc.save(job.fileName.endsWith(".pdf") ? job.fileName : `${job.fileName}.pdf`);
}

export async function cardPdfBytes(job: { deck: CardDeckPages; design: DesignSpec; title?: string }): Promise<ArrayBuffer> {
  const pages = [...job.deck.fronts, ...job.deck.backs];
  const doc = await buildDocument({ pages, design: job.design, title: job.title ?? "Card deck" });
  return doc.output("arraybuffer") as ArrayBuffer;
}

/** Builds a PDF from free-standing ops pages, each page using its own size. */
async function buildOpsDocument(job: { pages: CardOpsPage[]; design: DesignSpec; title: string }): Promise<Doc> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const first = job.pages[0] ?? { pageW: 8.5, pageH: 11, ops: [] };
  const orient = (page: CardOpsPage) => (page.pageW > page.pageH ? "landscape" : "portrait");
  const doc = new JsPdf({
    unit: "in",
    format: [first.pageW, first.pageH],
    orientation: orient(first),
    compress: true,
  });
  doc.setProperties({ title: job.title || "Print", creator: "TryTools" });
  job.pages.forEach((page, index) => {
    if (index > 0) doc.addPage([page.pageW, page.pageH], orient(page));
    drawCardOpsPage(doc, page, job.design);
  });
  return doc;
}

export async function cardOpsPdfBytes(job: { pages: CardOpsPage[]; design: DesignSpec; title?: string }): Promise<ArrayBuffer> {
  const doc = await buildOpsDocument({ pages: job.pages, design: job.design, title: job.title ?? "Print" });
  return doc.output("arraybuffer") as ArrayBuffer;
}

export async function downloadCardOpsPdf(job: { pages: CardOpsPage[]; design: DesignSpec; title: string; fileName: string }): Promise<void> {
  const doc = await buildOpsDocument({ pages: job.pages, design: job.design, title: job.title });
  doc.save(job.fileName.endsWith(".pdf") ? job.fileName : `${job.fileName}.pdf`);
}
