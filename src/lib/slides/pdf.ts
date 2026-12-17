/**
 * Writes a PDF from a deck: one 16:9 page per slide. Text and pictures print
 * as they look on screen. Transitions and speaker notes stay in the editor.
 */

import type { jsPDF } from "jspdf";
import { measureTextFit } from "./fit";
import { htmlHasList, htmlToPlainText, parseHtml } from "./html";
import {
  readableText,
  themeById,
  type Deck,
  type FontId,
  type Slide,
  type SlideElement,
  type Theme,
} from "./types";

/** The page is 13.333 x 7.5 inches, in points. */
const PAGE_W = 960;
const PAGE_H = 540;

type Doc = jsPDF;
/** The GState class, loaded with jsPDF so the bundle stays lazy. */
type GStateClass = (typeof import("jspdf"))["GState"];

function hexToRgb(value: string): [number, number, number] {
  const clean = value.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

type PdfFont = "helvetica" | "times" | "courier";

function pdfFont(font: FontId | undefined): PdfFont {
  if (font === "serif" || font === "times") return "times";
  if (font === "mono") return "courier";
  return "helvetica";
}

function pdfStyle(element: SlideElement): "normal" | "bold" | "italic" | "bolditalic" {
  if (element.bold && element.italic) return "bolditalic";
  if (element.bold) return "bold";
  if (element.italic) return "italic";
  return "normal";
}

const px = (percent: number, total: number) => (percent / 100) * total;

function drawBackground(doc: Doc, slide: Slide, themeBg: string): void {
  const colour = slide.background || themeBg;
  doc.setFillColor(...hexToRgb(colour));
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");

  if (slide.backgroundImage && /^data:image\/(png|jpe?g);base64,/i.test(slide.backgroundImage)) {
    try {
      const format = slide.backgroundImage.startsWith("data:image/png") ? "PNG" : "JPEG";
      doc.addImage(slide.backgroundImage, format, 0, 0, PAGE_W, PAGE_H, undefined, "FAST");
    } catch {
      /* A broken picture must not stop the export. */
    }
  }

  /* The HTML cover sits above the background picture, like it does on screen. */
  if (slide.coverImage && /^data:image\/(png|jpe?g);base64,/i.test(slide.coverImage)) {
    try {
      const format = slide.coverImage.startsWith("data:image/png") ? "PNG" : "JPEG";
      doc.addImage(slide.coverImage, format, 0, 0, PAGE_W, PAGE_H, undefined, "FAST");
    } catch {
      /* A broken cover must not stop the export. */
    }
  }
}

function drawShape(doc: Doc, element: SlideElement, themeAccent: string, GState: GStateClass): void {
  const x = px(element.x, PAGE_W);
  const y = px(element.y, PAGE_H);
  const w = px(element.w, PAGE_W);
  const h = px(element.h, PAGE_H);
  const radius = Math.max(0, element.radius ?? 0);

  if (element.opacity !== undefined && element.opacity < 1) {
    doc.setGState(new GState({ opacity: element.opacity }));
  }

  if (element.fill) {
    doc.setFillColor(...hexToRgb(element.fill));
  }
  const hasBorder = Boolean(element.borderColor) && (element.borderWidth ?? 0) > 0;
  if (hasBorder) {
    doc.setDrawColor(...hexToRgb(element.borderColor ?? themeAccent));
    doc.setLineWidth(element.borderWidth ?? 1);
  }

  const style = element.fill && hasBorder ? "FD" : element.fill ? "F" : hasBorder ? "D" : "";
  if (style) {
    if (radius > 0) doc.roundedRect(x, y, w, h, Math.min(radius, w / 2, h / 2), Math.min(radius, w / 2, h / 2), style);
    else doc.rect(x, y, w, h, style);
  }

  if (element.opacity !== undefined && element.opacity < 1) {
    doc.setGState(new GState({ opacity: 1 }));
  }
}

function drawImage(doc: Doc, element: SlideElement): void {
  if (!element.src || !/^data:image\/(png|jpe?g);base64,/i.test(element.src)) return;
  const x = px(element.x, PAGE_W);
  const y = px(element.y, PAGE_H);
  const w = px(element.w, PAGE_W);
  const h = px(element.h, PAGE_H);
  const format = element.src.startsWith("data:image/png") ? "PNG" : "JPEG";

  let drawX = x;
  let drawY = y;
  let drawW = w;
  let drawH = h;
  try {
    const props = doc.getImageProperties(element.src);
    const ratio = props.width / props.height;
    const boxRatio = w / h;
    if (element.fit === "cover") {
      if (ratio > boxRatio) {
        drawH = h;
        drawW = h * ratio;
      } else {
        drawW = w;
        drawH = w / ratio;
      }
      drawX = x + (w - drawW) / 2;
      drawY = y + (h - drawH) / 2;
      doc.saveGraphicsState();
      doc.rect(x, y, w, h);
      doc.clip();
      doc.discardPath();
    } else if (ratio > boxRatio) {
      drawW = w;
      drawH = w / ratio;
      drawY = y + (h - drawH) / 2;
    } else {
      drawH = h;
      drawW = h * ratio;
      drawX = x + (w - drawW) / 2;
    }
    doc.addImage(element.src, format, drawX, drawY, drawW, drawH, undefined, "FAST");
    if (element.fit === "cover") doc.restoreGraphicsState();
  } catch {
    /* Skip a picture that jsPDF cannot read. */
  }
}

function drawText(doc: Doc, element: SlideElement, themeInk: string, GState: GStateClass): void {
  const text = element.text ?? "";
  if (!text.trim()) return;

  const x = px(element.x, PAGE_W);
  const y = px(element.y, PAGE_H);
  const w = px(element.w, PAGE_W);
  const h = px(element.h, PAGE_H);
  let size = (element.size ?? 20) * measureTextFit(element).scale;

  doc.setFont(pdfFont(element.font), pdfStyle(element));
  doc.setTextColor(...hexToRgb(element.color || themeInk));
  if (element.opacity !== undefined && element.opacity < 1) {
    doc.setGState(new GState({ opacity: element.opacity }));
  }

  /* The shared measure uses the browser fonts. jsPDF wraps with its own, so
     shrink again when the lines still do not fit. */
  let lineHeight = size * (element.lineHeight ?? 1.3);
  let indent = 0;
  let textWidth = w;
  let lines: { text: string; bullet: boolean }[] = [];

  for (let attempt = 0; attempt < 20; attempt += 1) {
    doc.setFontSize(size);
    indent = element.bullets ? size * 1.15 : 0;
    textWidth = Math.max(10, w - indent);
    lines = [];
    for (const paragraph of text.split("\n")) {
      if (!paragraph) {
        lines.push({ text: "", bullet: false });
        continue;
      }
      const wrapped = doc.splitTextToSize(paragraph, textWidth) as string[];
      wrapped.forEach((line, index) =>
        lines.push({ text: line, bullet: Boolean(element.bullets) && index === 0 })
      );
    }
    lineHeight = size * (element.lineHeight ?? 1.3);
    if (lines.length * lineHeight <= h + 1) break;
    size *= 0.98;
  }

  const blockHeight = lines.length * lineHeight;
  let startY = y;
  if (element.valign === "middle") startY = y + Math.max(0, (h - blockHeight) / 2);
  else if (element.valign === "bottom") startY = y + Math.max(0, h - blockHeight);

  const align = element.bullets
    ? "left"
    : element.align === "center"
      ? "center"
      : element.align === "right"
        ? "right"
        : "left";
  const anchorX = element.bullets ? x : align === "center" ? x + w / 2 : align === "right" ? x + w : x;

  lines.forEach((line, index) => {
    if (!line.text) return;
    const lineY = startY + index * lineHeight + size * 0.15;
    if (line.bullet) doc.text("•", x + 1, lineY, { baseline: "top" });
    doc.text(line.text, anchorX + indent, lineY, { align, baseline: "top" });
  });

  if (element.opacity !== undefined && element.opacity < 1) {
    doc.setGState(new GState({ opacity: 1 }));
  }
}

function drawHtml(doc: Doc, element: SlideElement, theme: Theme): void {
  const blocks = parseHtml(element.html ?? "");
  if (!blocks.length) return;

  const x = px(element.x, PAGE_W);
  const y = px(element.y, PAGE_H);
  const w = px(element.w, PAGE_W);
  const h = px(element.h, PAGE_H);
  const plain = htmlToPlainText(blocks);
  const base =
    (element.size ?? 16) *
    measureTextFit({ ...element, text: plain, bullets: htmlHasList(blocks) }).scale;
  const family = pdfFont(element.font);
  const lineHeightFor = (size: number) => size * (element.lineHeight ?? 1.3);

  const layout = (size: number) => {
    const words: {
      x: number;
      y: number;
      width: number;
      text: string;
      bold: boolean;
      italic: boolean;
      underline: boolean;
      href?: string;
    }[] = [];
    let cursorY = y;
    let number = 0;
    let previous: "ul" | "ol" | undefined;

    for (const block of blocks) {
      const indent = block.list ? size * 1.3 : 0;
      let cursorX = x + indent;
      let first = true;
      number = block.list ? (block.list === previous ? number + 1 : 1) : 0;
      previous = block.list;

      if (block.list) {
        const mark = block.list === "ol" ? `${number}.` : "•";
        doc.setFont(family, "normal");
        doc.setFontSize(size);
        words.push({
          x,
          y: cursorY,
          width: doc.getTextWidth(mark),
          text: mark,
          bold: false,
          italic: false,
          underline: false,
        });
      }

      for (const run of block.runs) {
        const bold = run.bold === true;
        const italic = run.italic === true;
        doc.setFont(family, bold && italic ? "bolditalic" : bold ? "bold" : italic ? "italic" : "normal");
        doc.setFontSize(size);
        for (const token of run.text.split(/(\s+)/)) {
          if (!token) continue;
          if (/^\s+$/.test(token)) {
            cursorX += doc.getTextWidth(" ");
            continue;
          }
          const width = doc.getTextWidth(token);
          if (!first && cursorX + width > x + w + 1) {
            cursorY += lineHeightFor(size);
            cursorX = x + indent;
          }
          words.push({
            x: cursorX,
            y: cursorY,
            width,
            text: token,
            bold,
            italic,
            underline: run.underline === true,
            href: run.href,
          });
          cursorX += width;
          first = false;
        }
      }
      cursorY += lineHeightFor(size);
    }

    /* Centre or right-align each drawn line inside the box. */
    if (element.align === "center" || element.align === "right") {
      const lines = new Map<number, typeof words>();
      for (const word of words) {
        const group = lines.get(word.y);
        if (group) group.push(word);
        else lines.set(word.y, [word]);
      }
      for (const group of lines.values()) {
        const left = Math.min(...group.map((word) => word.x));
        const right = Math.max(...group.map((word) => word.x + word.width));
        const width = right - left;
        const offset =
          element.align === "center" ? x + (w - width) / 2 - left : x + w - width - left;
        for (const word of group) word.x += offset;
      }
    }

    return words;
  };

  let size = base;
  let words = layout(size);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const bottom = Math.max(y, ...words.map((word) => word.y + lineHeightFor(size)));
    if (bottom <= y + h + 1) break;
    size *= 0.96;
    words = layout(size);
  }

  const colour = element.color || theme.ink;
  doc.setTextColor(...hexToRgb(colour));
  for (const word of words) {
    doc.setFont(
      family,
      word.bold && word.italic ? "bolditalic" : word.bold ? "bold" : word.italic ? "italic" : "normal"
    );
    doc.setFontSize(size);
    doc.text(word.text, word.x, word.y + size * 0.15, { baseline: "top" });
    if (word.href) doc.link(word.x, word.y, word.width, lineHeightFor(size), { url: word.href });
  }
}

function drawTable(doc: Doc, element: SlideElement, theme: Theme): void {
  const rows = (element.rows ?? []).filter((row) => Array.isArray(row));
  if (!rows.length) return;

  const columns = Math.max(1, ...rows.map((row) => row.length));
  const x = px(element.x, PAGE_W);
  const y = px(element.y, PAGE_H);
  const w = px(element.w, PAGE_W);
  const h = px(element.h, PAGE_H);
  const cellW = w / columns;
  const cellH = h / rows.length;
  const size = element.size ?? 14;
  const headerFill = element.headerFill ?? theme.accent;
  const body = element.color || theme.ink;
  const border = element.borderColor || theme.muted;
  const pad = 4;

  doc.setLineWidth(0.75);
  doc.setDrawColor(...hexToRgb(border));

  rows.forEach((row, rowIndex) => {
    for (let column = 0; column < columns; column += 1) {
      const cellX = x + column * cellW;
      const cellY = y + rowIndex * cellH;
      if (rowIndex === 0) {
        doc.setFillColor(...hexToRgb(headerFill));
        doc.rect(cellX, cellY, cellW, cellH, "FD");
      } else if (element.stripe !== false && rowIndex % 2 === 0) {
        doc.setFillColor(...hexToRgb(theme.surface));
        doc.rect(cellX, cellY, cellW, cellH, "FD");
      } else {
        doc.rect(cellX, cellY, cellW, cellH, "D");
      }

      const text = row[column] ?? "";
      if (!text) continue;
      doc.setFont(pdfFont(element.font), rowIndex === 0 ? "bold" : "normal");
      doc.setFontSize(size);
      doc.setTextColor(
        ...hexToRgb(rowIndex === 0 ? readableText(headerFill, theme.ink) : body)
      );
      const lines = doc.splitTextToSize(text, Math.max(10, cellW - pad * 2)) as string[];
      const lineHeight = size * 1.2;
      const fit = Math.max(1, Math.floor((cellH - pad * 2) / lineHeight));
      const shown = lines.slice(0, fit);
      const startY = cellY + Math.max(pad, (cellH - shown.length * lineHeight) / 2);
      shown.forEach((line, index) => {
        doc.text(line, cellX + pad, startY + index * lineHeight, { baseline: "top" });
      });
    }
  });
}

function drawSlide(doc: Doc, slide: Slide, deck: Deck, GState: GStateClass): void {
  const theme = themeById(deck.theme);
  drawBackground(doc, slide, theme.bg);
  for (const element of slide.elements) {
    if (element.type === "shape") drawShape(doc, element, theme.accent, GState);
    else if (element.type === "image") drawImage(doc, element);
    else if (element.type === "table") drawTable(doc, element, theme);
    else if (element.type === "html") drawHtml(doc, element, theme);
    else drawText(doc, element, theme.ink, GState);
  }
}

export async function buildPdf(deck: Deck): Promise<Blob> {
  const { jsPDF: JsPdf, GState } = await import("jspdf");
  const doc = new JsPdf({
    orientation: "landscape",
    unit: "pt",
    format: [PAGE_W, PAGE_H],
    compress: true,
  });
  doc.setProperties({
    title: deck.title,
    creator: "TryTools Slide Maker",
    subject: "Slide deck",
  });

  const slides = deck.slides;
  slides.forEach((slide, index) => {
    if (index > 0) doc.addPage([PAGE_W, PAGE_H], "landscape");
    drawSlide(doc, slide, deck, GState);
  });

  return doc.output("blob");
}
