import type { jsPDF } from "jspdf";
import { MASS_ELIMINATION_REFERENCES } from "./engine";
import { massMysteryNoun } from "./types";
import type { MassBookDesign, MassEliminationBook, MassPage } from "./types";

type Doc = jsPDF;

type Layout = {
  doc: Doc;
  pageW: number;
  pageH: number;
  trimW: number;
  trimH: number;
  trimX: number;
  trimY: number;
  bleed: number;
  margin: number;
  rightEdge: number;
  top: number;
  contentBottom: number;
  folioY: number;
  contentW: number;
  gutter: number;
  frameLeft: number;
  frameTop: number;
  frameWidth: number;
  frameHeight: number;
  pageNo: number;
  y: number;
  title: string;
  design: MassBookDesign;
  meta: PdfMeta;
};

type TocSlot = {
  key: string;
  label: string;
  level: number;
  y: number;
  rightEdge: number;
};

type PdfMeta = {
  pages: Record<string, number>;
  tocSlots: TocSlot[];
  tocPage?: number;
};

const PAGE_W = 8.5;
const PAGE_H = 11;
const KDP_TRIM_W = 6;
const KDP_TRIM_H = 9;
const KDP_BLEED = 0.125;

function clean(value: string): string {
  return String(value)
    .replace(/[–—]/g, "-")
    .replace(/·/g, "-")
    .replace(/’/g, "'")
    .replace(/“|”/g, '"')
    .replace(/\u00a0/g, " ");
}

function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  if (value.length !== 6) return [157, 119, 63];
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function printDimensions(design: MassBookDesign) {
  const isKdp = design.printPreset === "kdp-6x9";
  const bleed = isKdp && design.kdpBleed ? KDP_BLEED : 0;
  const trimW = isKdp ? KDP_TRIM_W : PAGE_W;
  const trimH = isKdp ? KDP_TRIM_H : PAGE_H;
  return {
    trimW,
    trimH,
    bleed,
    pageW: trimW + bleed,
    pageH: trimH + bleed * 2,
  };
}

function kdpGutterForPages(totalPages: number): number {
  if (totalPages <= 150) return 0.375;
  if (totalPages <= 300) return 0.5;
  if (totalPages <= 500) return 0.625;
  if (totalPages <= 700) return 0.75;
  return 0.875;
}

function setPageMetrics(layout: Layout, pageNo: number) {
  const isKdp = layout.design.printPreset === "kdp-6x9";
  const recto = pageNo % 2 === 1;
  layout.trimX = isKdp && layout.bleed ? (recto ? 0 : layout.bleed) : 0;
  layout.trimY = layout.bleed;

  const outside = isKdp ? 0.5 : 0.72;
  const topBottom = isKdp ? 0.75 : 0.72;
  const left = isKdp ? (recto ? layout.gutter : outside) : 0.72;
  const right = isKdp ? (recto ? outside : layout.gutter) : 0.72;
  layout.margin = layout.trimX + left;
  layout.rightEdge = layout.trimX + layout.trimW - right;
  layout.top = layout.trimY + topBottom;
  layout.contentBottom = layout.trimY + layout.trimH - topBottom;
  layout.contentW = layout.rightEdge - layout.margin;
  layout.folioY = layout.contentBottom + 0.36;

  const frameInsetX = isKdp ? 0.3 : 0.5904;
  const frameInsetY = isKdp ? 0.62 : 0.5904;
  layout.frameLeft = layout.trimX + frameInsetX;
  layout.frameTop = layout.trimY + frameInsetY;
  layout.frameWidth = layout.trimW - frameInsetX * 2;
  layout.frameHeight = layout.trimH - frameInsetY * 2;
}

function createLayout(doc: Doc, title: string, design: MassBookDesign, totalPages: number): Layout {
  const dims = printDimensions(design);
  const layout: Layout = {
    doc,
    ...dims,
    trimX: 0,
    trimY: 0,
    margin: 0,
    rightEdge: dims.pageW,
    top: 0,
    contentBottom: dims.pageH,
    folioY: dims.pageH,
    contentW: dims.pageW,
    gutter: design.printPreset === "kdp-6x9" ? kdpGutterForPages(totalPages) : 0.72,
    frameLeft: 0,
    frameTop: 0,
    frameWidth: dims.pageW,
    frameHeight: dims.pageH,
    pageNo: 1,
    y: 0,
    title,
    design,
    meta: { pages: {}, tocSlots: [] },
  };
  setPageMetrics(layout, 1);
  layout.y = layout.top;
  return layout;
}

function setFont(
  doc: Doc,
  size: number,
  style: "normal" | "bold" | "italic" = "normal",
  family: "times" | "helvetica" = "times"
) {
  doc.setFont(family, style);
  doc.setFontSize(size);
}

function drawFooter(layout: Layout) {
  if (layout.pageNo <= 1) return;
  const { doc, margin, rightEdge, folioY, pageNo, title } = layout;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(124, 116, 101);
  doc.text(clean(title), margin, folioY, { baseline: "middle" });
  doc.text(String(pageNo), rightEdge, folioY, { align: "right", baseline: "middle" });
}

function drawPageBorder(layout: Layout) {
  if (layout.design.pageBorder === "none") return;
  const { doc, frameLeft, frameTop, frameWidth, frameHeight, design } = layout;
  const color = hexToRgb(design.accentColor);
  doc.setDrawColor(...color);
  doc.setLineWidth(design.pageBorder === "double" ? 0.02 : 0.009);
  doc.rect(frameLeft, frameTop, frameWidth, frameHeight, "S");
  if (design.pageBorder === "double") {
    const inner = 0.07;
    doc.setLineWidth(0.006);
    doc.rect(frameLeft + inner, frameTop + inner, frameWidth - inner * 2, frameHeight - inner * 2, "S");
  }
}

function newPage(layout: Layout) {
  drawFooter(layout);
  layout.doc.addPage([layout.pageW, layout.pageH], "portrait");
  layout.pageNo += 1;
  setPageMetrics(layout, layout.pageNo);
  drawPageBorder(layout);
  layout.y = layout.top;
}

function ensure(layout: Layout, height: number) {
  if (layout.y + height > layout.contentBottom) newPage(layout);
}

function paragraph(
  layout: Layout,
  text: string,
  options: {
    size?: number;
    style?: "normal" | "bold" | "italic";
    color?: [number, number, number];
    lineHeight?: number;
    gap?: number;
    family?: "times" | "helvetica";
  } = {}
) {
  const size = options.size ?? 10;
  const lineHeight = options.lineHeight ?? 1.4;
  const gap = options.gap ?? 0.08;
  layout.doc.setFont(options.family ?? "times", options.style ?? "normal");
  layout.doc.setFontSize(size);
  layout.doc.setTextColor(...(options.color ?? [42, 39, 34]));
  const lines = layout.doc.splitTextToSize(clean(text), layout.contentW) as string[];
  const height = lines.length * size * lineHeight * 0.0139 + gap;
  ensure(layout, height);
  layout.doc.text(lines, layout.margin, layout.y, { baseline: "top" });
  layout.y += height;
}

function sectionLabel(layout: Layout, text: string, color: [number, number, number] = [150, 94, 48]) {
  layout.doc.setFont("helvetica", "bold");
  layout.doc.setFontSize(8);
  layout.doc.setTextColor(...color);
  layout.doc.text(text.toUpperCase(), layout.margin, layout.y);
  layout.y += 0.5;
}

function rule(layout: Layout, color: [number, number, number] = [198, 188, 171], gap = 0.16) {
  layout.doc.setDrawColor(...color);
  layout.doc.setLineWidth(0.008);
  layout.doc.line(layout.margin, layout.y, layout.rightEdge, layout.y);
  layout.y += gap;
}

function drawCover(layout: Layout, book: MassEliminationBook) {
  const { doc, pageW, pageH, trimX, trimW, contentW, contentBottom, frameLeft, frameTop, frameWidth, frameHeight, design } = layout;
  const accent = hexToRgb(design.accentColor);
  const tagline = design.coverTagline || "A mass elimination mystery";
  const stats = `${formatNumber(book.quality.totals.candidates)} names  ·  ${book.pages.length} pages  ·  ${book.clues.length} questions`;
  const centerX = trimX + trimW / 2;

  if (design.coverStyle === "modern") {
    if (design.printFriendlyPages) doc.setFillColor(255, 255, 255);
    else doc.setFillColor(250, 248, 243);
    doc.rect(0, 0, pageW, pageH, "F");
    doc.setFillColor(...accent);
    doc.rect(frameLeft + 0.04, frameTop, 0.12, frameHeight, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...accent);
    doc.text("MASS ELIMINATION MYSTERY", frameLeft + 0.34, pageH * 0.12);
    doc.setFont("times", "bold");
    doc.setFontSize(35);
    doc.setTextColor(37, 32, 26);
    const titleLines = doc.splitTextToSize(clean(book.title), contentW - 0.7) as string[];
    titleLines.slice(0, 5).forEach((line, index) => {
      doc.text(line, frameLeft + 0.34, pageH * 0.26 + index * 0.44);
    });
    doc.setFont("times", "italic");
    doc.setFontSize(14);
    doc.setTextColor(94, 82, 68);
    doc.text(clean(book.subtitle || tagline), frameLeft + 0.34, pageH * 0.52);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(clean(tagline), frameLeft + 0.34, pageH * 0.61);
    doc.text(stats, frameLeft + 0.34, pageH * 0.68);
    doc.setFont("times", "normal");
    doc.setFontSize(13);
    doc.setTextColor(37, 32, 26);
    doc.text(clean(book.author || "TryTools Press"), frameLeft + 0.34, contentBottom);
    return;
  }

  if (design.printFriendlyPages || design.coverStyle === "minimal") {
    doc.setFillColor(255, 255, 255);
  } else {
    doc.setFillColor(247, 243, 234);
  }
  doc.rect(0, 0, pageW, pageH, "F");
  doc.setDrawColor(...accent);
  doc.setLineWidth(design.coverStyle === "minimal" ? 0.012 : 0.03);
  doc.rect(frameLeft, frameTop, frameWidth, frameHeight, "S");
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.008);
  doc.line(frameLeft, pageH * 0.17, frameLeft + frameWidth, pageH * 0.17);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...accent);
  doc.text("MASS ELIMINATION MYSTERY", centerX, pageH * 0.13, { align: "center" });
  doc.setFont("times", "bold");
  doc.setFontSize(37);
  doc.setTextColor(37, 32, 26);
  const titleLines = doc.splitTextToSize(clean(book.title), contentW - 0.35) as string[];
  titleLines.slice(0, 5).forEach((line, index) => {
    doc.text(line, centerX, pageH * 0.31 + index * 0.48, { align: "center" });
  });
  doc.setFont("times", "italic");
  doc.setFontSize(15);
  doc.setTextColor(94, 82, 68);
  const subtitleLines = doc.splitTextToSize(clean(book.subtitle || "A mass elimination mystery"), contentW) as string[];
  subtitleLines.slice(0, 3).forEach((line, index) => {
    doc.text(line, centerX, pageH * 0.57 + index * 0.22, { align: "center" });
  });
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.02);
  doc.line(centerX - contentW * 0.34, pageH * 0.67, centerX + contentW * 0.34, pageH * 0.67);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(94, 82, 68);
  doc.text(stats, centerX, pageH * 0.73, { align: "center" });
  doc.setFont("times", "italic");
  doc.setFontSize(12);
  doc.text(clean(tagline), centerX, pageH * 0.79, { align: "center" });
  doc.setFont("times", "normal");
  doc.setFontSize(13);
  doc.setTextColor(37, 32, 26);
  doc.text(clean(book.author || "TryTools Press"), centerX, contentBottom, { align: "center" });
}

function drawCopyright(layout: Layout, book: MassEliminationBook) {
  const { design } = layout;
  if (!design.showCopyright && !design.dedication.trim()) return;
  newPage(layout);
  const heading = design.showCopyright ? "Copyright" : "Dedication";
  sectionLabel(layout, heading);
  setFont(layout.doc, 21, "bold");
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text(heading, layout.margin, layout.y);
  layout.y += 0.46;
  if (design.showCopyright) {
    paragraph(layout, design.copyrightText, { size: 9.4, lineHeight: 1.5, gap: 0.24 });
    paragraph(layout, `First edition · ${new Date().getFullYear()}`, {
      size: 8.2,
      color: [124, 116, 101],
      lineHeight: 1.3,
      gap: 0.18,
    });
  }
  if (design.dedication.trim()) {
    layout.y += 0.55;
    paragraph(layout, design.dedication, {
      size: 12,
      style: "italic",
      color: [94, 82, 68],
      lineHeight: 1.55,
      gap: 0.1,
    });
  }
}

function drawToc(layout: Layout, book: MassEliminationBook) {
  const { design } = layout;
  if (!design.showToc) return;
  newPage(layout);
  layout.meta.tocPage = layout.pageNo;
  sectionLabel(layout, "Contents");
  setFont(layout.doc, 26, "bold");
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text("Contents", layout.margin, layout.y);
  layout.y += 0.56;

  const addRow = (key: string, label: string, level = 0) => {
    const { doc, rightEdge, margin, design: tocDesign } = layout;
    const y = layout.y;
    doc.setFont(level ? "times" : "helvetica", level ? "normal" : "bold");
    doc.setFontSize(level ? 11 : 9);
    const rowColor: [number, number, number] = level ? [52, 48, 42] : hexToRgb(tocDesign.accentColor);
    doc.setTextColor(...rowColor);
    doc.text(clean(label), margin + level * 0.22, y);
    doc.setDrawColor(209, 196, 175);
    doc.setLineWidth(0.005);
    doc.setLineDashPattern([0.02, 0.04], 0);
    const lineStart = margin + level * 0.22 + doc.getTextWidth(clean(label)) + 0.14;
    if (lineStart < rightEdge - 0.48) {
      doc.line(lineStart, y + 0.01, rightEdge - 0.42, y + 0.01);
    }
    doc.setLineDashPattern([], 0);
    layout.meta.tocSlots.push({ key, label, level, y, rightEdge });
    layout.y += level ? 0.3 : 0.34;
  };

  addRow("how-to", "How to solve");
  addRow("questions", "The questions");
  book.chapters.forEach((chapter) => {
    addRow(`chapter-${chapter.number}`, `Chapter ${chapter.number}. ${chapter.title}`, 1);
  });
  addRow("answer", design.answerKeyHeading || "Answer key");
  if (design.showNotesPage) addRow("notes", design.notesHeading || "Notes");
  if (design.backMatterText.trim()) addRow("back", design.backMatterHeading || "About the book");
}

function fillTocPageNumbers(layout: Layout) {
  const { doc, meta } = layout;
  if (!meta.tocPage) return;
  doc.setPage(meta.tocPage);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(94, 82, 68);
  meta.tocSlots.forEach((slot) => {
    const page = meta.pages[slot.key];
    if (page) doc.text(String(page), slot.rightEdge, slot.y, { align: "right" });
  });
}

function drawHowToSolve(layout: Layout, book: MassEliminationBook) {
  newPage(layout);
  layout.meta.pages["how-to"] = layout.pageNo;
  sectionLabel(layout, "The rules");
  setFont(layout.doc, 26, "bold");
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text("How to solve", layout.margin, layout.y);
  layout.y += 0.44;
  paragraph(layout, layout.design.introduction.trim() || book.description, {
    size: 10.5,
    lineHeight: 1.45,
    gap: 0.16,
  });

  const steps = [
    "The Name Register is one continuous run of first names, arranged in virtual pages and chapters. The page numbers at the top of each register page are the page numbers used by the questions.",
    `Every question is true for the ${massMysteryNoun(book.settings.mystery)}. Read a question, then cross off every name that fails it. A name only stays in the running if it passes every question so far.`,
    "Page clues refer to the printed page number of a name. Facing pages are paired as 1 and 2, 3 and 4, 5 and 6, and so on.",
    "Every printed entry is a single first name. A question about a name means that printed first name.",
    "Keep going until one name remains. Write that name in the answer box, then check the answer key at the back of the book.",
  ];
  layout.y += 0.08;
  steps.forEach((step, index) => {
    paragraph(layout, `${index + 1}. ${step}`, { size: 9.8, lineHeight: 1.42, gap: 0.1 });
  });

  layout.y += 0.16;
  setFont(layout.doc, 12, "bold");
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text("Reference notes", layout.margin, layout.y);
  layout.y += 0.24;
  paragraph(
    layout,
    `US presidents' first names: ${MASS_ELIMINATION_REFERENCES.presidents.join(", ")}.`,
    { size: 8.4, color: [94, 82, 68], lineHeight: 1.35, gap: 0.08 }
  );
  paragraph(
    layout,
    `The Beatles: ${MASS_ELIMINATION_REFERENCES.beatles.join(", ")}.`,
    { size: 8.4, color: [94, 82, 68], lineHeight: 1.35, gap: 0.08 }
  );
  paragraph(
    layout,
    `The Kardashian family: ${MASS_ELIMINATION_REFERENCES.kardashians.join(", ")}.`,
    { size: 8.4, color: [94, 82, 68], lineHeight: 1.35, gap: 0.08 }
  );
  paragraph(
    layout,
    "A repeated name can appear more than once in the register. Each printed entry is a separate candidate.",
    { size: 8.4, style: "italic", color: [94, 82, 68], lineHeight: 1.35, gap: 0.08 }
  );

  layout.y += 0.2;
  rule(layout);
  paragraph(layout, "Answer box", { size: 9, family: "helvetica", color: [124, 116, 101], gap: 0.02 });
  layout.y += 0.38;
  layout.doc.setDrawColor(120, 108, 92);
  layout.doc.setLineWidth(0.01);
  layout.doc.line(layout.margin, layout.y, layout.margin + layout.contentW, layout.y);
  layout.y += 0.12;
}

function drawQuestions(layout: Layout, book: MassEliminationBook) {
  newPage(layout);
  layout.meta.pages["questions"] = layout.pageNo;
  sectionLabel(layout, "The questions");
  setFont(layout.doc, 26, "bold");
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text(
    clean(`${layout.design.cluesHeading || "The questions"} - ${book.clues.length}`),
    layout.margin,
    layout.y
  );
  layout.y += 0.42;
  paragraph(layout, layout.design.cluesIntro, {
    size: 9.8,
    color: [94, 82, 68],
    lineHeight: 1.35,
    gap: 0.18,
  });

  book.clues.forEach((clue) => {
    layout.y += 0.04;
    ensure(layout, 0.62);
    layout.doc.setFont("helvetica", "bold");
    layout.doc.setFontSize(8);
    layout.doc.setTextColor(138, 91, 39);
    layout.doc.text(`${clue.number}.`, layout.margin, layout.y);
    if (layout.design.showClueTypes) {
      layout.doc.setFont("helvetica", "normal");
      layout.doc.setFontSize(6.8);
      layout.doc.setTextColor(154, 141, 123);
      layout.doc.text(clue.kind.toUpperCase(), layout.margin + 0.28, layout.y);
      layout.y += 0.15;
    }
    layout.doc.setFont("times", "normal");
    layout.doc.setFontSize(11);
    layout.doc.setTextColor(42, 39, 34);
    const lines = layout.doc.splitTextToSize(clean(clue.text), layout.contentW - 0.28) as string[];
    layout.doc.text(lines, layout.margin + 0.28, layout.y, { baseline: "top" });
    layout.y += Math.max(0.22, lines.length * 0.17 + 0.1);
  });

  layout.y += 0.25;
  ensure(layout, 0.7);
  rule(layout);
  layout.doc.setFont("times", "italic");
  layout.doc.setFontSize(12);
  layout.doc.setTextColor(42, 39, 34);
  layout.doc.text(`The ${massMysteryNoun(book.settings.mystery)} is`, layout.margin, layout.y + 0.15);
  layout.doc.setDrawColor(120, 108, 92);
  layout.doc.setLineWidth(0.01);
  layout.doc.line(layout.margin + 1.05, layout.y + 0.17, layout.margin + layout.contentW, layout.y + 0.17);
  layout.y += 0.42;
}

function drawRegister(layout: Layout, book: MassEliminationBook) {
  const centerX = layout.trimX + layout.trimW / 2;
  book.chapters.forEach((chapter) => {
    newPage(layout);
    layout.meta.pages[`chapter-${chapter.number}`] = layout.pageNo;
    layout.doc.setFont("helvetica", "bold");
    layout.doc.setFontSize(8);
    layout.doc.setTextColor(138, 91, 39);
    layout.doc.text(`Chapter ${chapter.number}.`, centerX, layout.y, { align: "center" });
    layout.y += 0.48;
    layout.doc.setFont("times", "bold");
    layout.doc.setFontSize(23);
    layout.doc.setTextColor(37, 32, 26);
    const titleLines = layout.doc.splitTextToSize(clean(chapter.title), layout.contentW) as string[];
    titleLines.forEach((line, index) => {
      layout.doc.text(line, centerX, layout.y + index * 0.32, { align: "center" });
    });
    layout.y += titleLines.length * 0.32 + 0.5;

    chapter.pageNumbers.forEach((pageNumber, index) => {
      if (index > 0) newPage(layout);
      const page = book.pages[pageNumber - 1];
      if (!page) return;
      if (index > 0) {
        layout.doc.setFont("helvetica", "bold");
        layout.doc.setFontSize(8);
        layout.doc.setTextColor(138, 91, 39);
        layout.doc.text(`CHAPTER ${chapter.number}  ·  ${chapter.title.toUpperCase()}`, layout.margin, layout.y);
        layout.y += 0.2;
      }
      drawRegisterPageContent(layout, page);
    });
  });
}

function drawRegisterPageContent(layout: Layout, page: MassPage) {
  layout.doc.setFont("helvetica", "bold");
  layout.doc.setFontSize(8);
  layout.doc.setTextColor(138, 91, 39);
  layout.doc.text(`PAGE ${String(page.pageNumber).padStart(2, "0")}`, layout.margin, layout.y);
  layout.doc.setFont("helvetica", "normal");
  layout.doc.setFontSize(7.2);
  layout.doc.setTextColor(154, 141, 123);
  layout.doc.text(`Chapter ${page.chapterNumber}  ·  facing page ${page.facingPage}`, layout.rightEdge, layout.y, { align: "right" });
  layout.y += 0.22;
  layout.doc.setDrawColor(209, 196, 175);
  layout.doc.setLineWidth(0.008);
  layout.doc.line(layout.margin, layout.y, layout.rightEdge, layout.y);
  layout.y += 0.3;
  drawNameFlow(layout, page.candidates.map((candidate) => candidate.name));
  drawRegisterPageExtras(layout);
}

function drawRegisterPageExtras(layout: Layout) {
  const { doc, margin, rightEdge, contentW, contentBottom, design } = layout;
  if (!design.showRegisterPageExtras) return;

  const accent = hexToRgb(design.accentColor);
  const heading = clean(design.pageNoteHeading || "Page notes").toUpperCase();
  const noteText = clean(design.pageNoteText);
  doc.setFont("times", "normal");
  doc.setFontSize(8.4);
  const noteLines = noteText ? (doc.splitTextToSize(noteText, contentW - 0.28) as string[]) : [];
  const headingH = 0.3;
  const textH = noteLines.length ? noteLines.length * 0.14 + 0.08 : 0;
  const available = contentBottom - layout.y - 0.12;
  let lineCount = Math.max(0, Math.min(8, Math.round(Number(design.pageNoteLines) || 0)));
  let panelH = headingH + textH + lineCount * 0.24 + 0.12;

  if (panelH > available) {
    lineCount = Math.max(0, Math.floor((available - headingH - textH - 0.12) / 0.24));
    panelH = headingH + textH + lineCount * 0.24 + 0.12;
  }
  if (panelH > available || panelH < 0.35) return;

  const top = contentBottom - panelH;
  if (design.printFriendlyPages) doc.setFillColor(255, 255, 255);
  else doc.setFillColor(250, 248, 243);
  doc.rect(margin, top, contentW, panelH, "F");
  doc.setFillColor(...accent);
  doc.rect(margin, top, 0.045, panelH, "F");
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.007);
  doc.line(margin, top, rightEdge, top);

  let y = top + 0.19;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...accent);
  doc.text(heading, margin + 0.16, y);

  y = top + headingH + (noteLines.length ? 0.03 : 0);
  if (noteLines.length) {
    doc.setFont("times", "normal");
    doc.setFontSize(8.4);
    doc.setTextColor(52, 48, 42);
    doc.text(noteLines, margin + 0.16, y, { baseline: "top" });
    y += textH;
  }

  if (lineCount > 0) {
    doc.setDrawColor(209, 196, 175);
    doc.setLineWidth(0.005);
    for (let index = 0; index < lineCount; index += 1) {
      const lineY = y + 0.12 + index * 0.22;
      doc.line(margin + 0.16, lineY, rightEdge - 0.16, lineY);
    }
  }
}

/**
 * The register prints as one continuous, justified river of first names, the
 * way a mass-elimination book reads. Names are never arranged in columns.
 */
function drawNameFlow(layout: Layout, names: string[]) {
  const { doc, margin, contentW } = layout;
  const size = 11.5;
  const lineHeight = 0.25;
  doc.setFont("times", "normal");
  doc.setFontSize(size);
  doc.setTextColor(52, 48, 42);

  const spaceWidth = doc.getTextWidth(" ");
  const lines: { names: string[]; width: number }[] = [];
  let current: string[] = [];
  let currentWidth = 0;

  for (const name of names) {
    const cleanName = clean(name);
    const nameWidth = doc.getTextWidth(cleanName);
    const nextWidth = currentWidth + (current.length ? spaceWidth : 0) + nameWidth;
    if (current.length && nextWidth > contentW) {
      lines.push({ names: current, width: currentWidth });
      current = [cleanName];
      currentWidth = nameWidth;
    } else {
      current.push(cleanName);
      currentWidth = nextWidth;
    }
  }
  if (current.length) lines.push({ names: current, width: currentWidth });

  lines.forEach((line, lineIndex) => {
    const y = layout.y + lineIndex * lineHeight;
    doc.text(line.names.join(" "), margin, y, { baseline: "top" });
  });
  layout.y += lines.length * lineHeight + 0.2;
}

function drawAnswerKey(layout: Layout, book: MassEliminationBook) {
  newPage(layout);
  layout.meta.pages["answer"] = layout.pageNo;
  sectionLabel(layout, "The solution");
  setFont(layout.doc, 27, "bold");
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text(clean(layout.design.answerKeyHeading || "Answer key"), layout.margin, layout.y);
  layout.y += 0.46;

  const answer = book.candidates.find((candidate) => candidate.id === book.answerId);
  const answerPage = book.pages.find((page) => page.pageNumber === answer?.pageNumber);
  const answerChapter = book.chapters.find((chapter) => chapter.number === answer?.chapterNumber);

  layout.doc.setFont("times", "italic");
  layout.doc.setFontSize(13);
  layout.doc.setTextColor(94, 82, 68);
  layout.doc.text(`The ${massMysteryNoun(book.settings.mystery)} is`, layout.margin, layout.y);
  layout.y += 0.3;
  layout.doc.setFont("times", "bold");
  layout.doc.setFontSize(26);
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text(clean(book.answerName), layout.margin, layout.y);
  layout.y += 0.44;
  paragraph(
    layout,
    `Page ${answerPage?.pageNumber ?? "?"}${answerChapter ? `  ·  Chapter ${answerChapter.number}: ${answerChapter.title}` : ""}`,
    { size: 10.5, color: [94, 82, 68], lineHeight: 1.3, gap: 0.1 }
  );
  paragraph(layout, `${book.clues.length} questions leave exactly one name standing.`, {
    size: 9.5,
    color: [94, 82, 68],
    style: "italic",
    lineHeight: 1.3,
    gap: 0.2,
  });

  if (layout.design.showAudit) {
    layout.y += 0.16;
    rule(layout);
    paragraph(layout, "Question audit", { size: 10, style: "bold", gap: 0.06 });
    paragraph(layout, "Rule-out counts are measured against the full register.", {
      size: 8.4,
      color: [124, 116, 101],
      gap: 0.12,
    });
    book.clues.forEach((clue) => {
      ensure(layout, 0.4);
      layout.doc.setFont("helvetica", "bold");
      layout.doc.setFontSize(7.2);
      layout.doc.setTextColor(138, 91, 39);
      layout.doc.text(`${clue.number}.`, layout.margin, layout.y);
      layout.doc.setFont("times", "normal");
      layout.doc.setFontSize(8.6);
      layout.doc.setTextColor(52, 48, 42);
      const lines = layout.doc.splitTextToSize(clean(clue.text), layout.contentW - 1.4) as string[];
      layout.doc.text(lines, layout.margin + 0.28, layout.y, { baseline: "top" });
      layout.doc.setFont("helvetica", "normal");
      layout.doc.setFontSize(6.8);
      layout.doc.setTextColor(154, 141, 123);
      layout.doc.text(`${formatNumber(clue.ruleOutCount)} ruled out`, layout.rightEdge, layout.y, { align: "right" });
      layout.y += Math.max(0.18, lines.length * 0.14 + 0.06);
    });
  }
  layout.y += 0.18;
  paragraph(layout, "This is a work of fiction. All names and references are used as puzzle material.", {
    size: 7.8,
    style: "italic",
    color: [154, 141, 123],
    lineHeight: 1.25,
    gap: 0.05,
  });
}

function drawNotesPage(layout: Layout) {
  if (!layout.design.showNotesPage) return;
  newPage(layout);
  layout.meta.pages["notes"] = layout.pageNo;
  sectionLabel(layout, "Notes");
  setFont(layout.doc, 26, "bold");
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text(clean(layout.design.notesHeading || "Notes"), layout.margin, layout.y);
  layout.y += 0.55;
  layout.doc.setDrawColor(209, 196, 175);
  layout.doc.setLineWidth(0.006);
  for (let index = 0; index < 20; index += 1) {
    layout.doc.line(layout.margin, layout.y, layout.rightEdge, layout.y);
    layout.y += 0.34;
  }
}

function drawBackMatter(layout: Layout, book: MassEliminationBook) {
  const { design } = layout;
  if (!design.backMatterText.trim()) return;
  newPage(layout);
  layout.meta.pages["back"] = layout.pageNo;
  sectionLabel(layout, "Afterword");
  setFont(layout.doc, 24, "bold");
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text(clean(design.backMatterHeading || "About the book"), layout.margin, layout.y);
  layout.y += 0.48;
  paragraph(layout, design.backMatterText, { size: 10.5, lineHeight: 1.55, gap: 0.22 });
  layout.y += 0.28;
  rule(layout);
  paragraph(layout, `Generated by TryTools · ${book.author || "TryTools Press"}`, {
    size: 8.2,
    color: [124, 116, 101],
    lineHeight: 1.3,
    gap: 0.05,
  });
}

function drawAnswerCover(layout: Layout, book: MassEliminationBook) {
  const { doc, pageW, pageH, trimX, trimW, contentW, frameLeft, frameTop, frameWidth, frameHeight, design } = layout;
  const accent = hexToRgb(design.accentColor);
  const centerX = trimX + trimW / 2;
  if (design.printFriendlyPages) doc.setFillColor(255, 255, 255);
  else doc.setFillColor(247, 243, 234);
  doc.rect(0, 0, pageW, pageH, "F");
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.03);
  doc.rect(frameLeft, frameTop, frameWidth, frameHeight, "S");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...accent);
  doc.text("MASS ELIMINATION MYSTERY", centerX, pageH * 0.2, { align: "center" });
  doc.setFont("times", "bold");
  doc.setFontSize(30);
  doc.setTextColor(37, 32, 26);
  const title = doc.splitTextToSize(clean(book.title), contentW) as string[];
  title.slice(0, 3).forEach((line, index) => {
    doc.text(line, centerX, pageH * 0.34 + index * 0.4, { align: "center" });
  });
  doc.setFont("times", "italic");
  doc.setFontSize(14);
  doc.setTextColor(94, 82, 68);
  doc.text(clean(design.answerKeyHeading || "Answer key"), centerX, pageH * 0.57, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(clean(`${formatNumber(book.quality.totals.candidates)} names  ·  ${book.clues.length} questions`), centerX, pageH * 0.66, {
    align: "center",
  });
}

export async function massEliminationPdf(
  book: MassEliminationBook,
  options: { answersOnly?: boolean } = {}
): Promise<Doc> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const dims = printDimensions(book.settings.design);
  const doc = new JsPdf({
    unit: "in",
    format: [dims.pageW, dims.pageH],
    orientation: "portrait",
    compress: true,
  });
  doc.setProperties({
    title: options.answersOnly ? `${book.title} - Answer Key` : book.title,
    subject: "Mass elimination mystery book",
    author: book.author || "TryTools",
    creator: "TryTools Mass Elimination Studio",
  });

  const estimatedTotalPages = book.pages.length + (options.answersOnly ? 2 : 10);
  const layout = createLayout(doc, book.title, book.settings.design, estimatedTotalPages);
  if (options.answersOnly) {
    drawAnswerCover(layout, book);
    drawAnswerKey(layout, book);
  } else {
    drawCover(layout, book);
    drawCopyright(layout, book);
    drawToc(layout, book);
    drawHowToSolve(layout, book);
    drawQuestions(layout, book);
    drawRegister(layout, book);
    drawAnswerKey(layout, book);
    drawNotesPage(layout);
    drawBackMatter(layout, book);
  }
  drawFooter(layout);
  if (!options.answersOnly) fillTocPageNumbers(layout);
  return doc;
}

export async function massEliminationPdfBytes(
  book: MassEliminationBook,
  options: { answersOnly?: boolean } = {}
): Promise<ArrayBuffer> {
  const doc = await massEliminationPdf(book, options);
  return doc.output("arraybuffer") as ArrayBuffer;
}

export async function downloadMassEliminationPdf(
  book: MassEliminationBook,
  options: { answersOnly?: boolean; fileName?: string } = {}
): Promise<void> {
  const doc = await massEliminationPdf(book, options);
  const base = (options.fileName || book.title || "mass-elimination-mystery")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  doc.save(`${base || "mass-elimination-mystery"}${options.answersOnly ? "-answer-key" : ""}.pdf`);
}
