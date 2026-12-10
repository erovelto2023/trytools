import { GState, type jsPDF } from "jspdf";
import { caseDetails, castCards, chapterStory, fillCaseText, storyScenesFit } from "./caseFile";
import { WORKED_EXAMPLE, clueLead, howToSteps } from "./content";
import { evidenceCardTitles, evidenceRows, fitName } from "./evidence";
import { sideCasePuzzles, type SideCaseSection } from "./sideCase";
import { MASS_ELIMINATION_REFERENCES } from "./engine";
import { entryLabel, massMysteryNoun, massThemeInfo } from "./types";
import {
  AMAZON_MIN_PAGES,
  marginInsetsFor,
  WORKSHEET_SIZES,
  type WorksheetPageSize,
} from "./worksheet";
import type {
  MassBookDesign,
  MassEliminationBook,
  MassExtraBlock,
  MassExtraPage,
  MassPage,
  MassPageElement,
  MassPageOverlay,
} from "./types";

type Doc = jsPDF;

/** jsPDF standard faces. Courier is the closest built-in typewriter face. */
type FontFamily = "times" | "helvetica" | "courier";

/** Set at the start of each PDF so every helper picks up the chosen font. */
let bodyFamily: FontFamily = "times";

function setBodyFamily(design: MassBookDesign): FontFamily {
  bodyFamily = design.bodyFont === "sans" ? "helvetica" : design.bodyFont === "typewriter" ? "courier" : "times";
  return bodyFamily;
}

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

type PdfMeta = {
  pages: Record<string, number>;
  /** Printed page numbers. A page without an entry prints no folio. */
  folios: Record<number, string>;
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

function coverLabel(book: MassEliminationBook): string {
  return `MASS ELIMINATION ${massThemeInfo(book.settings.theme).story.toUpperCase()}`;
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

/** Greyscale mode uses one neutral ink so KDP can print on the cheaper press. */
function accentOf(design: MassBookDesign): [number, number, number] {
  return design.grayscale ? [88, 88, 88] : hexToRgb(design.accentColor);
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
    meta: { pages: {}, folios: {} },
  };
  setPageMetrics(layout, 1);
  layout.y = layout.top;
  return layout;
}

function setFont(
  doc: Doc,
  size: number,
  style: "normal" | "bold" | "italic" | "bolditalic" = "normal",
  family: FontFamily = bodyFamily
) {
  doc.setFont(family, style);
  doc.setFontSize(size);
}

function drawFooter(layout: Layout) {
  if (layout.pageNo <= 1) return;
  const label = layout.meta.folios[layout.pageNo];
  if (!label) return;
  const { doc, margin, rightEdge, folioY, title } = layout;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(124, 116, 101);
  doc.text(clean(title), margin, folioY, { baseline: "middle" });
  doc.text(label, rightEdge, folioY, { align: "right", baseline: "middle" });
}

function drawPageBorder(layout: Layout) {
  if (layout.design.pageBorder === "none") return;
  const { doc, frameLeft, frameTop, frameWidth, frameHeight, design } = layout;
  const color = accentOf(design);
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
    family?: FontFamily;
  } = {}
) {
  const size = options.size ?? 10;
  const lineHeight = options.lineHeight ?? 1.4;
  const gap = options.gap ?? 0.08;
  layout.doc.setFont(options.family ?? bodyFamily, options.style ?? "normal");
  layout.doc.setFontSize(size);
  layout.doc.setTextColor(...(options.color ?? [42, 39, 34]));
  const lines = layout.doc.splitTextToSize(clean(text), layout.contentW) as string[];
  const height = lines.length * size * lineHeight * 0.0139 + gap;
  ensure(layout, height);
  layout.doc.text(lines, layout.margin, layout.y, { baseline: "top" });
  layout.y += height;
}

function sectionLabel(layout: Layout, text: string, color?: [number, number, number]) {
  layout.doc.setFont("helvetica", "bold");
  layout.doc.setFontSize(8);
  layout.doc.setTextColor(...(color ?? accentOf(layout.design)));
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
  const accent = accentOf(design);
  const words = massThemeInfo(book.settings.theme);
  const tagline = design.coverTagline || words.tagline;
  const stats = `${formatNumber(book.quality.totals.candidates)} ${words.many}  ·  ${book.pages.length} pages  ·  ${book.clues.length} questions`;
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
    doc.text(coverLabel(book), frameLeft + 0.34, pageH * 0.12);
    doc.setFont(bodyFamily, "bold");
    doc.setTextColor(37, 32, 26);
    const titleSizes = [35, 32, 29, 26, 23, 20, 17];
    let titleSize = titleSizes[titleSizes.length - 1];
    let titleLines: string[] = [];
    for (const size of titleSizes) {
      doc.setFontSize(size);
      titleSize = size;
      titleLines = doc.splitTextToSize(clean(book.title), contentW - 0.7) as string[];
      if (titleLines.length <= 5) break;
    }
    doc.setFontSize(titleSize);
    titleLines.slice(0, 8).forEach((line, index) => {
      doc.text(line, frameLeft + 0.34, pageH * 0.26 + index * 0.44);
    });
    doc.setFont(bodyFamily, "italic");
    doc.setFontSize(14);
    doc.setTextColor(94, 82, 68);
    doc.text(clean(book.subtitle || tagline), frameLeft + 0.34, pageH * 0.52);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(clean(tagline), frameLeft + 0.34, pageH * 0.61);
    doc.text(stats, frameLeft + 0.34, pageH * 0.68);
    doc.setFont(bodyFamily, "normal");
    doc.setFontSize(13);
    doc.setTextColor(37, 32, 26);
    doc.text(clean(book.author || "TryTools Press"), frameLeft + 0.34, contentBottom);
    return;
  }

  if (design.grayscale || design.printFriendlyPages || design.coverStyle === "minimal") {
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
  doc.text(coverLabel(book), centerX, pageH * 0.13, { align: "center" });
  doc.setFont(bodyFamily, "bold");
  doc.setTextColor(37, 32, 26);
  const titleSizes = [37, 34, 31, 28, 25, 22, 19, 16];
  let titleSize = titleSizes[titleSizes.length - 1];
  let titleLines: string[] = [];
  for (const size of titleSizes) {
    doc.setFontSize(size);
    titleSize = size;
    titleLines = doc.splitTextToSize(clean(book.title), contentW - 0.35) as string[];
    if (titleLines.length <= 5) break;
  }
  doc.setFontSize(titleSize);
  titleLines.slice(0, 8).forEach((line, index) => {
    doc.text(line, centerX, pageH * 0.31 + index * 0.48, { align: "center" });
  });
  doc.setFont(bodyFamily, "italic");
  doc.setFontSize(15);
  doc.setTextColor(94, 82, 68);
  const subtitleLines = doc.splitTextToSize(
    clean(book.subtitle || massThemeInfo(book.settings.theme).tagline),
    contentW
  ) as string[];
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
  doc.setFont(bodyFamily, "italic");
  doc.setFontSize(12);
  doc.text(clean(tagline), centerX, pageH * 0.79, { align: "center" });
  doc.setFont(bodyFamily, "normal");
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
  sectionLabel(layout, "Contents");
  setFont(layout.doc, 26, "bold");
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text("Contents", layout.margin, layout.y);
  layout.y += 0.56;

  const addRow = (label: string, level = 0, pageLabel?: string) => {
    const { doc, rightEdge, margin, design: tocDesign } = layout;
    ensure(layout, 0.42);
    const y = layout.y;
    doc.setFont(level ? bodyFamily : "helvetica", level ? "normal" : "bold");
    doc.setFontSize(level ? 11 : 9);
    const rowColor: [number, number, number] = level ? [52, 48, 42] : accentOf(tocDesign);
    doc.setTextColor(...rowColor);
    doc.text(clean(label), margin + level * 0.22, y);
    const labelWidth = doc.getTextWidth(clean(label));
    if (pageLabel) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(94, 82, 68);
      doc.text(pageLabel, rightEdge, y, { align: "right" });
    }
    doc.setDrawColor(209, 196, 175);
    doc.setLineWidth(0.005);
    doc.setLineDashPattern([0.02, 0.04], 0);
    const lineStart = margin + level * 0.22 + labelWidth + 0.14;
    if (lineStart < rightEdge - 0.48) {
      doc.line(lineStart, y + 0.01, rightEdge - 0.42, y + 0.01);
    }
    doc.setLineDashPattern([], 0);
    layout.y += level ? 0.3 : 0.34;
  };

  if (design.showCaseFile) addRow(design.caseFileHeading || "The case file");
  if (design.showCastCards) addRow("The cast");
  addRow("How to solve");
  addRow("A worked example");
  addRow(design.cluesHeading || massThemeInfo(book.settings.theme).cluesHeading);
  if (design.evidenceCards) addRow("Evidence cards");
  if (design.sideCases) addRow("Side cases");
  book.chapters.forEach((chapter) => {
    addRow(`Chapter ${chapter.number}. ${chapter.title}`, 1, String(chapter.pageStart));
  });
  if (design.showChallenge) addRow(design.challengeHeading || "Challenge to the reader");
  addRow(design.answerKeyHeading || "Answer key");
  if (design.showEpilogue) addRow(design.epilogueHeading || "Epilogue");
  if (design.showNotesPage) addRow(design.notesHeading || "Notes");
  if (design.backMatterText.trim()) addRow(design.backMatterHeading || "About the book");

  layout.doc.setFont("helvetica", "normal");
  layout.doc.setFontSize(7.6);
  layout.doc.setTextColor(154, 141, 123);
  layout.doc.text(
    `Page numbers are the ${massThemeInfo(book.settings.theme).register} page numbers printed in the footer of each page.`,
    layout.margin,
    layout.y + 0.12
  );
}

function drawCaseFile(layout: Layout, book: MassEliminationBook) {
  const { design, doc, margin, rightEdge, contentW } = layout;
  if (!design.showCaseFile) return;
  newPage(layout);
  layout.meta.pages["case-file"] = layout.pageNo;
  sectionLabel(layout, "Case file");
  setFont(doc, 24, "bold");
  doc.setTextColor(37, 32, 26);
  doc.text(clean(design.caseFileHeading || "The case file"), margin, layout.y);
  layout.y += 0.44;

  const details = caseDetails(book);
  const text = fillCaseText(book, design.caseFileText);
  paragraph(layout, text, { size: 10.5, lineHeight: 1.5, gap: 0.3 });

  layout.y += 0.1;
  setFont(doc, 11, "bold");
  doc.setTextColor(37, 32, 26);
  doc.text("Case facts", margin, layout.y);
  layout.y += 0.3;
  const rows: [string, string][] = [
    ["Victim", details.victim],
    ["Scene", details.place],
    ["Found", details.date],
    ["Case no.", details.caseNumber],
  ];
  rows.forEach(([label, value]) => {
    ensure(layout, 0.34);
    const rowColor = accentOf(design);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.4);
    doc.setTextColor(...rowColor);
    doc.text(clean(label).toUpperCase(), margin, layout.y);
    doc.setFont(bodyFamily, "normal");
    doc.setFontSize(10.2);
    doc.setTextColor(52, 48, 42);
    doc.text(clean(value), margin + 1.15, layout.y);
    doc.setDrawColor(209, 196, 175);
    doc.setLineWidth(0.005);
    doc.setLineDashPattern([0.02, 0.04], 0);
    doc.line(margin + 1.15 + doc.getTextWidth(clean(value)) + 0.12, layout.y - 0.02, rightEdge, layout.y - 0.02);
    doc.setLineDashPattern([], 0);
    layout.y += 0.3;
  });

  layout.y += 0.18;
  setFont(doc, 11, "bold");
  doc.setTextColor(37, 32, 26);
  doc.text("Cast of characters", margin, layout.y);
  layout.y += 0.3;
  const cast: [string, string][] = [
    [details.detective, `Lead investigator. Wrote down every ${massThemeInfo(book.settings.theme).one}.`],
    [details.witnesses[0], "Booked the room next door."],
    [details.witnesses[1], "Heard the argument just after midnight."],
    [details.witnesses[2], "Found the door open at dawn."],
  ];
  cast.forEach(([name, role]) => {
    ensure(layout, 0.34);
    doc.setFont(bodyFamily, "bold");
    doc.setFontSize(10);
    doc.setTextColor(37, 32, 26);
    doc.text(clean(name), margin, layout.y);
    doc.setFont(bodyFamily, "italic");
    doc.setFontSize(9.4);
    doc.setTextColor(94, 82, 68);
    const roleLines = doc.splitTextToSize(clean(role), contentW - 1.35) as string[];
    doc.text(roleLines, margin + 1.35, layout.y, { baseline: "alphabetic" });
    layout.y += Math.max(0.3, roleLines.length * 0.18 + 0.14);
  });

  layout.y += 0.14;
  paragraph(
    layout,
    `Every ${massThemeInfo(book.settings.theme).one} in the cast also appears in the ${massThemeInfo(book.settings.theme).register}. The answer key names only the one person the questions cannot rule out.`,
    { size: 8.4, style: "italic", color: [124, 116, 101], lineHeight: 1.35, gap: 0.08 }
  );
}

function drawCastCards(layout: Layout, book: MassEliminationBook) {
  const { design, doc, margin, rightEdge, contentW, contentBottom } = layout;
  if (!design.showCastCards) return;
  const cast = castCards(book);

  newPage(layout);
  layout.meta.pages["cast-cards"] = layout.pageNo;
  sectionLabel(layout, "The cast");
  setFont(doc, 24, "bold");
  doc.setTextColor(37, 32, 26);
  doc.text("The cast", margin, layout.y);
  layout.y += 0.24;
  setFont(doc, 9.2, "italic");
  doc.setTextColor(94, 82, 68);
  doc.text("Four people. One long register. Every card is a face to keep in mind.", margin, layout.y);
  layout.y += 0.42;

  const accent = accentOf(design);
  // Two cards per page, sized to the trim, so 6x9 and 8.5x11 both look calm.
  const cardH = Math.max(2.2, (contentBottom - 0.06 - layout.y - 0.3 - 0.18) / 2);
  const picH = cardH - 0.24;
  const picW = picH * 0.74;
  cast.forEach((person, index) => {
    if (index > 0 && index % 2 === 0) newPage(layout);
    if (layout.y + cardH > contentBottom - 0.1) newPage(layout);
    const top = layout.y;
    if (design.grayscale || design.printFriendlyPages) doc.setFillColor(255, 255, 255);
    else doc.setFillColor(248, 244, 236);
    doc.rect(margin, top, picW, picH, "F");
    const photo = design.castPortraits[index] ?? "";
    let placed = false;
    if (photo) {
      try {
        doc.addImage(photo, photo.startsWith("data:image/png") ? "PNG" : "JPEG", margin, top, picW, picH, undefined, "FAST");
        placed = true;
      } catch {
        placed = false;
      }
    }
    if (!placed) {
      const initials = clean(person.name)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("");
      doc.setFont(bodyFamily, "bold");
      doc.setFontSize(34);
      doc.setTextColor(...accent);
      doc.text(initials, margin + picW / 2, top + picH / 2 + 0.12, { align: "center" });
    }
    doc.setDrawColor(...accent);
    doc.setLineWidth(0.02);
    doc.rect(margin, top, picW, picH, "S");
    doc.setLineWidth(0.006);
    doc.rect(margin + 0.06, top + 0.06, picW - 0.12, picH - 0.12, "S");

    const textX = margin + picW + 0.34;
    const textW = contentW - picW - 0.34;
    setFont(doc, 10.2, "normal");
    const bioLines = doc.splitTextToSize(clean(person.bio), textW) as string[];
    const shownBio = bioLines.slice(0, 6);
    // Centre the text column against the picture, so tall cards stay balanced.
    const blockH = 0.24 + 0.34 + 0.18 + shownBio.length * 0.17;
    const ty = top + Math.max(0.2, (cardH - blockH) / 2);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.4);
    doc.setTextColor(...accent);
    doc.text(clean(person.role).toUpperCase(), textX, ty);
    setFont(doc, 20, "bold");
    doc.setTextColor(37, 32, 26);
    doc.text(clean(person.name), textX, ty + 0.38);
    doc.setDrawColor(...accent);
    doc.setLineWidth(0.014);
    doc.line(textX, ty + 0.52, textX + 1, ty + 0.52);
    setFont(doc, 10.2, "normal");
    doc.setTextColor(52, 48, 42);
    doc.text(shownBio, textX, ty + 0.68);
    doc.setDrawColor(224, 214, 197);
    doc.setLineWidth(0.005);
    doc.line(margin, top + cardH + 0.16, rightEdge, top + cardH + 0.16);
    layout.y = top + cardH + 0.3;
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

  const words = massThemeInfo(book.settings.theme);
  if (book.settings.useSurnames) {
    paragraph(layout, `Each ${words.one} is printed with a surname. Every question tests the first name only, so ignore the surname.`, {
      size: 10,
      style: "italic",
      color: [94, 82, 68],
      gap: 0.14,
    });
  }

  const steps = howToSteps(massMysteryNoun(book.settings.mystery), book.settings.useSurnames, words);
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
    `A repeated ${words.one} can appear more than once in the ${words.register}. Each printed entry is a separate candidate.`,
    { size: 8.4, style: "italic", color: [94, 82, 68], lineHeight: 1.35, gap: 0.08 }
  );

  layout.y += 0.2;
  rule(layout);
  paragraph(layout, "Answer box", { size: 9, family: "helvetica", color: [124, 116, 101], gap: 0.02 });
  layout.y += 0.38;
  layout.doc.setDrawColor(120, 108, 92);
  layout.doc.setLineWidth(0.01);
  layout.  doc.line(layout.margin, layout.y, layout.margin + layout.contentW, layout.y);
  layout.y += 0.12;
}

function drawWorkedExample(layout: Layout) {
  const { doc, margin, contentW } = layout;
  newPage(layout);
  sectionLabel(layout, "A worked example");
  setFont(doc, 24, "bold");
  doc.setTextColor(37, 32, 26);
  doc.text("A worked example", margin, layout.y);
  layout.y += 0.44;
  paragraph(layout, WORKED_EXAMPLE.intro, {
    size: 10,
    color: [94, 82, 68],
    lineHeight: 1.4,
    gap: 0.2,
  });

  const names = WORKED_EXAMPLE.names;
  const boxH = 0.9;
  ensure(layout, boxH + 0.3);
  const top = layout.y;
  if (layout.design.grayscale) doc.setFillColor(245, 245, 245);
  else doc.setFillColor(250, 248, 243);
  doc.rect(margin, top, contentW, boxH, "F");
  doc.setDrawColor(209, 196, 175);
  doc.setLineWidth(0.008);
  doc.rect(margin, top, contentW, boxH, "S");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...accentOf(layout.design));
  doc.text(clean(WORKED_EXAMPLE.caption), margin + 0.18, top + 0.2);
  doc.setFont(bodyFamily, "normal");
  doc.setFontSize(12);
  doc.setTextColor(52, 48, 42);
  doc.text(names.join("   "), margin + 0.18, top + 0.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(154, 141, 123);
  doc.text(clean(WORKED_EXAMPLE.note), margin + 0.18, top + 0.75);
  layout.y = top + boxH + 0.3;

  const steps = WORKED_EXAMPLE.steps;
  steps.forEach(([question, result]) => {
    ensure(layout, 0.7);
    doc.setFont(bodyFamily, "bold");
    doc.setFontSize(11);
    doc.setTextColor(37, 32, 26);
    doc.text(clean(question), margin, layout.y);
    layout.y += 0.2;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(94, 82, 68);
    doc.text(clean(result), margin + 0.24, layout.y);
    layout.y += 0.3;
  });

  ensure(layout, 0.6);
  rule(layout);
  doc.setFont(bodyFamily, "italic");
  doc.setFontSize(13);
  doc.setTextColor(37, 32, 26);
  doc.text(clean(WORKED_EXAMPLE.answer), margin, layout.y + 0.16);
  layout.y += 0.4;
  paragraph(layout, WORKED_EXAMPLE.closing, {
    size: 9,
    color: [94, 82, 68],
    lineHeight: 1.35,
    gap: 0.1,
  });
}

function drawCluesTitle(layout: Layout, book: MassEliminationBook) {
  const { design, doc, margin, contentW } = layout;
  if (!design.cluesTitlePage) return;
  newPage(layout);
  layout.meta.pages["clues-title"] = layout.pageNo;
  const accent = accentOf(design);
  const centerX = margin + contentW / 2;

  doc.setDrawColor(...accent);
  doc.setLineWidth(0.01);
  doc.rect(margin + 0.08, layout.top + 0.08, contentW - 0.16, layout.contentBottom - layout.top - 0.16, "S");

  const y = layout.top + 0.95;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(37, 32, 26);
  doc.text("THE", centerX, y, { align: "center" });
  const theWidth = doc.getTextWidth("THE");
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.014);
  doc.line(centerX - theWidth / 2 - 0.55, y - 0.045, centerX - theWidth / 2 - 0.16, y - 0.045);
  doc.line(centerX + theWidth / 2 + 0.16, y - 0.045, centerX + theWidth / 2 + 0.55, y - 0.045);

  setFont(doc, 52, "bold");
  doc.setTextColor(37, 32, 26);
  doc.text("CLUES", centerX, y + 0.72, { align: "center" });

  const dotY = y + 1.02;
  doc.setLineWidth(0.012);
  doc.setDrawColor(...accent);
  doc.line(centerX - 1.3, dotY, centerX - 0.14, dotY);
  doc.line(centerX + 0.14, dotY, centerX + 1.3, dotY);
  doc.setFillColor(...accent);
  doc.circle(centerX, dotY, 0.028, "F");

  // A line-art magnifier, drawn as vectors so it stays sharp at any trim.
  const lensX = centerX - 0.18;
  const lensY = layout.top + 5.3;
  doc.setDrawColor(37, 32, 26);
  doc.setLineWidth(0.035);
  doc.circle(lensX, lensY, 0.8, "S");
  doc.setLineWidth(0.012);
  doc.circle(lensX, lensY, 0.68, "S");
  doc.setLineWidth(0.14);
  doc.line(lensX + 0.56, lensY + 0.56, lensX + 1.35, lensY + 1.35);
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
    const accent = accentOf(layout.design);
    const textX = layout.margin + 0.54;
    const textW = layout.contentW - 0.54;
    const { lead, rest } = clueLead(clue.text);
    setFont(layout.doc, 10.8, "bold");
    const leadLines = lead ? (layout.doc.splitTextToSize(clean(lead), textW) as string[]) : [];
    setFont(layout.doc, 10.8, "normal");
    const restLines = rest ? (layout.doc.splitTextToSize(clean(rest), textW) as string[]) : [];
    const kindH = layout.design.showClueTypes ? 0.17 : 0;
    const blockH = (leadLines.length + restLines.length) * 0.19 + kindH + 0.2;
    ensure(layout, blockH + 0.12);
    layout.y += 0.08;

    // A circled number in the margin, as on a designed clue page.
    const circleY = layout.y + 0.1;
    layout.doc.setDrawColor(...accent);
    layout.doc.setLineWidth(0.014);
    layout.doc.circle(layout.margin + 0.19, circleY, 0.16, "S");
    layout.doc.setFont("helvetica", "bold");
    layout.doc.setFontSize(9.6);
    layout.doc.setTextColor(...accent);
    layout.doc.text(String(clue.number), layout.margin + 0.19, circleY + 0.05, { align: "center" });

    if (leadLines.length) {
      setFont(layout.doc, 10.8, "bold");
      layout.doc.setTextColor(37, 32, 26);
      layout.doc.text(leadLines, textX, layout.y, { baseline: "top" });
    }
    let textY = layout.y + leadLines.length * 0.19;
    if (restLines.length) {
      setFont(layout.doc, 10.8, "normal");
      layout.doc.setTextColor(52, 48, 42);
      layout.doc.text(restLines, textX, textY, { baseline: "top" });
    }
    textY += restLines.length * 0.19;
    if (layout.design.showClueTypes) {
      layout.doc.setFont("helvetica", "normal");
      layout.doc.setFontSize(6.8);
      layout.doc.setTextColor(154, 141, 123);
      layout.doc.text(clue.kind.toUpperCase(), textX, textY + 0.13);
    }
    layout.y = textY + kindH + 0.12;
    layout.doc.setDrawColor(216, 204, 185);
    layout.doc.setLineWidth(0.005);
    layout.doc.line(textX, layout.y, layout.rightEdge, layout.y);
    layout.y += 0.16;
  });

  layout.y += 0.25;
  ensure(layout, 0.7);
  rule(layout);
  layout.doc.setFont(bodyFamily, "italic");
  layout.doc.setFontSize(12);
  layout.doc.setTextColor(42, 39, 34);
  layout.doc.text(`The ${massMysteryNoun(book.settings.mystery)} is`, layout.margin, layout.y + 0.15);
  layout.doc.setDrawColor(120, 108, 92);
  layout.doc.setLineWidth(0.01);
  layout.doc.line(layout.margin + 1.05, layout.y + 0.17, layout.margin + layout.contentW, layout.y + 0.17);
  layout.y += 0.42;
}

function drawSideCaseSection(layout: Layout, section: SideCaseSection, dense: boolean) {
  const { doc, margin, rightEdge, contentW, contentBottom } = layout;
  const accent = accentOf(layout.design);

  if (section.kind === "note") {
    setFont(doc, 8.8, "italic");
    doc.setTextColor(94, 82, 68);
    const noteLines = doc.splitTextToSize(clean(section.text), contentW) as string[];
    ensure(layout, noteLines.length * 0.16 + 0.12);
    doc.text(noteLines, margin, layout.y, { baseline: "top" });
    layout.y += noteLines.length * 0.16 + 0.18;
    return;
  }

  if (section.heading) {
    ensure(layout, 0.32);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...accent);
    doc.text(section.heading.toUpperCase(), margin, layout.y);
    layout.y += dense ? 0.18 : 0.2;
  }

  if (section.kind === "text") {
    section.lines.forEach((line) => {
      setFont(doc, 9.6, section.italic ? "italic" : "normal");
      doc.setTextColor(
        section.italic ? 94 : 52,
        section.italic ? 82 : 48,
        section.italic ? 68 : 42
      );
      const lines = doc.splitTextToSize(clean(line), contentW) as string[];
      ensure(layout, lines.length * 0.17 + 0.04);
      doc.text(lines, margin, layout.y, { baseline: "top" });
      layout.y += lines.length * 0.17 + 0.06;
    });
    layout.y += 0.06;
    return;
  }

  if (section.kind === "grid") {
    const size = section.letters.length;
    const room = contentBottom - layout.y - 0.26;
    const wide = Math.min(contentW, 3.2);
    let cell = Math.min(0.32, wide / size, room / size);
    if (cell < 0.18) {
      newPage(layout);
      cell = Math.min(0.32, wide / size, (contentBottom - layout.y - 0.26) / size);
    }
    const cellUse = Math.max(0.16, cell);
    const gridW = cellUse * size;
    const left = margin + (contentW - gridW) / 2;
    const top = layout.y;
    doc.setDrawColor(226, 216, 198);
    doc.setLineWidth(0.004);
    section.letters.forEach((row, rowIndex) => {
      row.forEach((letter, colIndex) => {
        const x = left + colIndex * cellUse;
        const y = top + rowIndex * cellUse;
        doc.rect(x, y, cellUse, cellUse, "S");
        doc.setFont("courier", "bold");
        doc.setFontSize(cellUse * 30);
        doc.setTextColor(52, 48, 42);
        doc.text(letter, x + cellUse / 2, y + cellUse / 2, { align: "center", baseline: "middle" });
      });
    });
    layout.y = top + gridW + 0.22;
    return;
  }

  if (section.kind === "list") {
    const columns = Math.max(1, section.columns ?? 1);
    if (columns === 1 && !section.mono) {
      // Statements wrap. A long name must never be cut off.
      const size = dense ? 9 : 9.6;
      const lineGap = dense ? 0.155 : 0.17;
      section.items.forEach((item) => {
        setFont(doc, size, "normal");
        doc.setTextColor(52, 48, 42);
        const lines = doc.splitTextToSize(clean(item), contentW) as string[];
        ensure(layout, lines.length * lineGap + 0.06);
        doc.text(lines, margin, layout.y, { baseline: "top" });
        layout.y += lines.length * lineGap + 0.06;
      });
      layout.y += 0.04;
      return;
    }
    const colW = contentW / columns;
    const rows = Math.ceil(section.items.length / columns);
    const lineH = section.mono ? 0.24 : dense ? 0.27 : 0.32;
    ensure(layout, rows * lineH + 0.1);
    const top = layout.y;
    section.items.forEach((item, index) => {
      const row = Math.floor(index / columns);
      const col = index % columns;
      const x = margin + col * colW;
      const y = top + row * lineH;
      if (section.mono) {
        doc.setFont("courier", "bold");
        doc.setFontSize(9.6);
      } else {
        setFont(doc, 9.6, "normal");
      }
      doc.setTextColor(52, 48, 42);
      const value = fitName(clean(item), (text) => doc.getTextWidth(text), colW - 0.1);
      doc.text(value, x, y + lineH / 2, { baseline: "middle" });
    });
    layout.y = top + rows * lineH + 0.12;
    return;
  }

  if (section.kind === "table") {
    const count = section.head.length;
    const headH = dense ? 0.24 : 0.26;
    const lineH = dense ? 0.15 : 0.16;
    const padX = 0.08;
    const padY = dense ? 0.06 : 0.08;
    const minRow = dense ? 0.26 : 0.3;
    const widths =
      section.widths ??
      (count === 2
        ? [0.72, 0.28]
        : [0.4, ...Array.from({ length: count - 1 }, () => 0.6 / Math.max(1, count - 1))]);
    const measured = section.rows.map((row) =>
      row.map((cell, index) => {
        const width = contentW * (widths[index] ?? 0) - padX * 2;
        setFont(doc, 8.8, index === 0 ? "bold" : "normal");
        const lines = doc.splitTextToSize(clean(cell), width) as string[];
        return lines.length ? lines : [""];
      })
    );
    const heights = measured.map((cells) => {
      const rows = Math.max(1, ...cells.map((lines) => lines.length));
      return Math.max(minRow, rows * lineH + padY * 2);
    });
    ensure(layout, headH + heights.reduce((sum, value) => sum + value, 0) + 0.1);
    const top = layout.y;
    doc.setFillColor(236, 231, 221);
    doc.rect(margin, top, contentW, headH, "F");
    let x = margin;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(94, 82, 68);
    section.head.forEach((label, index) => {
      const width = contentW * (widths[index] ?? 0);
      doc.text(fitName(label.toUpperCase(), (text) => doc.getTextWidth(text), width - 0.12), x + 0.08, top + 0.17);
      x += width;
    });
    let y = top + headH;
    measured.forEach((cells, rowIndex) => {
      const rowH = heights[rowIndex] ?? minRow;
      doc.setDrawColor(226, 216, 198);
      doc.setLineWidth(0.004);
      doc.rect(margin, y, contentW, rowH, "S");
      let cellX = margin;
      cells.forEach((lines, index) => {
        const width = contentW * (widths[index] ?? 0);
        if (index > 0) doc.line(cellX, y, cellX, y + rowH);
        setFont(doc, 8.8, index === 0 ? "bold" : "normal");
        doc.setTextColor(index === 0 ? 37 : 52, index === 0 ? 32 : 48, index === 0 ? 26 : 42);
        const textH = lines.length * lineH;
        const startY = y + Math.max(padY, (rowH - textH) / 2);
        doc.text(lines, cellX + padX, startY, { baseline: "top" });
        cellX += width;
      });
      y += rowH;
    });
    layout.y = y + 0.18;
    return;
  }

  // Ruled lines to write on.
  const lineGap = dense ? 0.32 : 0.38;
  section.items.forEach((label) => {
    ensure(layout, lineGap);
    setFont(doc, 9, "normal");
    doc.setTextColor(94, 82, 68);
    const labelWidth = Math.max(1.1, doc.getTextWidth(label) / 72 + 0.18);
    doc.text(label, margin, layout.y + 0.12);
    doc.setDrawColor(198, 188, 171);
    doc.setLineWidth(0.006);
    doc.line(margin + labelWidth, layout.y + 0.18, rightEdge, layout.y + 0.18);
    layout.y += lineGap;
  });
  layout.y += 0.04;
}

function drawSideCases(layout: Layout, book: MassEliminationBook) {
  const { design, doc } = layout;
  if (!design.sideCases) return;
  const accent = accentOf(design);
  const dense = design.printPreset === "kdp-6x9";

  sideCasePuzzles(book).forEach((puzzle) => {
    newPage(layout);
    layout.meta.pages[`side-case-${puzzle.number}`] = layout.pageNo;
    sectionLabel(layout, puzzle.label);
    setFont(doc, dense ? 20 : 22, "bold");
    doc.setTextColor(37, 32, 26);
    doc.text(clean(puzzle.title), layout.margin, layout.y);
    layout.y += dense ? 0.26 : 0.3;
    setFont(doc, 8.6, "italic");
    doc.setTextColor(94, 82, 68);
    doc.text(`${puzzle.kind} · A side case. Claim the fact in the answer key.`, layout.margin, layout.y);
    layout.y += dense ? 0.26 : 0.3;
    paragraph(layout, puzzle.intro, { size: dense ? 9.2 : 9.8, lineHeight: 1.4, gap: dense ? 0.14 : 0.2 });
    layout.y += 0.06;

    puzzle.sections.forEach((section) => drawSideCaseSection(layout, section, dense));

    setFont(doc, 8.6, "normal");
    const rewardLines = (
      doc.splitTextToSize(
        "One true fact about the answer waits in the answer key, under Side cases. Solve this case first, then write the fact in your notebook.",
        layout.contentW - 0.28
      ) as string[]
    ).slice(0, 2);
    const boxH = 0.34 + rewardLines.length * 0.16;
    ensure(layout, boxH + 0.24);
    layout.y += 0.14;
    doc.setDrawColor(...accent);
    doc.setLineWidth(0.01);
    doc.rect(layout.margin, layout.y, layout.contentW, boxH, "S");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(...accent);
    doc.text("REWARD", layout.margin + 0.14, layout.y + 0.17);
    setFont(doc, 8.6, "normal");
    doc.setTextColor(52, 48, 42);
    doc.text(rewardLines, layout.margin + 0.14, layout.y + 0.3, { baseline: "top" });
    layout.y += boxH + 0.1;
  });
}

function drawEvidenceCards(layout: Layout, book: MassEliminationBook) {
  const { design, doc, margin, rightEdge, contentW, contentBottom } = layout;
  if (!design.evidenceCards) return;
  const accent = accentOf(design);

  newPage(layout);
  layout.meta.pages["evidence-cards"] = layout.pageNo;
  sectionLabel(layout, "Evidence cards");
  setFont(doc, 24, "bold");
  doc.setTextColor(37, 32, 26);
  doc.text("Evidence cards", margin, layout.y);
  layout.y += 0.24;
  setFont(doc, 9.2, "italic");
  doc.setTextColor(94, 82, 68);
  doc.text(
    "Take one card at a time. Apply the rule, cross off every name that fails it, then tick the card.",
    margin,
    layout.y
  );
  layout.y += 0.42;

  const perPage = 2;
  const gap = 0.3;
  const cardH = Math.min(2.95, (contentBottom - 0.1 - layout.y - gap) / perPage);
  const titles = evidenceCardTitles(book.clues);

  book.clues.forEach((clue, index) => {
    if (index > 0 && index % perPage === 0) newPage(layout);
    const top = layout.y;
    const cardNo = String(index + 1).padStart(2, "0");

    doc.setDrawColor(...accent);
    doc.setLineWidth(0.012);
    doc.rect(margin, top, contentW, cardH, "S");

    doc.setFillColor(...accent);
    doc.rect(margin, top, contentW, 0.28, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(255, 255, 255);
    doc.text(`EVIDENCE CARD ${cardNo}`, margin + 0.14, top + 0.185);
    doc.setFontSize(6.2);
    doc.text("APPLY TO THE REGISTER", rightEdge - 0.14, top + 0.185, { align: "right" });

    setFont(doc, 16, "bold");
    doc.setTextColor(37, 32, 26);
    const titleLines = (
      doc.splitTextToSize(clean(titles[clue.number] ?? clue.kind), contentW - 0.36) as string[]
    ).slice(0, 2);
    doc.text(titleLines, margin + 0.16, top + 0.52, { baseline: "top" });

    let y = top + 0.52 + titleLines.length * 0.22 + 0.16;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    doc.setTextColor(...accent);
    doc.text("THE RULE", margin + 0.16, y);
    y += 0.12;
    setFont(doc, 9.2, "normal");
    doc.setTextColor(52, 48, 42);
    const ruleLines = (doc.splitTextToSize(clean(clue.text), contentW - 0.32) as string[]).slice(0, 3);
    doc.text(ruleLines, margin + 0.16, y, { baseline: "top" });
    y += ruleLines.length * 0.15 + 0.16;

    const rows = evidenceRows(book, clue.number);
    const entryW = 0.6;
    const chapterW = 0.66;
    const pageW = 0.45;
    const nameX = margin + 0.16 + entryW + chapterW + pageW;
    const nameW = rightEdge - 0.16 - nameX;
    doc.setFillColor(236, 231, 221);
    doc.rect(margin + 0.16, y, contentW - 0.32, 0.2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6);
    doc.setTextColor(94, 82, 68);
    doc.text("ENTRY", margin + 0.2, y + 0.135);
    doc.text("CHAPTER", margin + 0.16 + entryW, y + 0.135);
    doc.text("PAGE", margin + 0.16 + entryW + chapterW, y + 0.135);
    doc.text("NAME", nameX, y + 0.125);
    y += 0.18;
    rows.forEach((row) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.6);
      doc.setTextColor(52, 48, 42);
      doc.text(String(row.entry), margin + 0.2, y + 0.13);
      doc.text(String(row.chapter), margin + 0.16 + entryW, y + 0.13);
      doc.text(String(row.page), margin + 0.16 + entryW + chapterW, y + 0.13);
      const label = fitName(clean(row.name), (value) => doc.getTextWidth(value), nameW);
      doc.text(label, nameX, y + 0.13);
      doc.setDrawColor(226, 216, 198);
      doc.setLineWidth(0.004);
      doc.line(margin + 0.16, y + 0.17, rightEdge - 0.16, y + 0.17);
      y += 0.17;
    });

    const tickY = top + cardH - 0.3;
    doc.setDrawColor(52, 48, 42);
    doc.setLineWidth(0.01);
    doc.rect(margin + 0.16, tickY, 0.15, 0.15);
    setFont(doc, 8.6, "normal");
    doc.setTextColor(52, 48, 42);
    doc.text(`Card ${cardNo} complete`, margin + 0.38, tickY + 0.11);

    layout.y = top + cardH + gap;
  });
}

function drawRegister(layout: Layout, book: MassEliminationBook) {
  const centerX = layout.trimX + layout.trimW / 2;
  const details = caseDetails(book);
  book.chapters.forEach((chapter) => {
    newPage(layout);
    layout.meta.pages[`chapter-${chapter.number}`] = layout.pageNo;
    layout.doc.setFont("helvetica", "bold");
    layout.doc.setFontSize(8);
    layout.doc.setTextColor(...accentOf(layout.design));
    layout.doc.text(`Chapter ${chapter.number}.`, centerX, layout.y, { align: "center" });
    layout.y += 0.48;
    layout.doc.setFont(bodyFamily, "bold");
    layout.doc.setFontSize(23);
    layout.doc.setTextColor(37, 32, 26);
    const titleLines = layout.doc.splitTextToSize(clean(chapter.title), layout.contentW) as string[];
    titleLines.forEach((line, index) => {
      layout.doc.text(line, centerX, layout.y + index * 0.32, { align: "center" });
    });
    layout.y += titleLines.length * 0.32 + 0.5;

    if (layout.design.storyMode && storyScenesFit(book, layout.design)) {
      layout.doc.setFont(bodyFamily, "italic");
      layout.doc.setFontSize(9.8);
      layout.doc.setTextColor(94, 82, 68);
      const storyLines = layout.doc.splitTextToSize(clean(chapterStory(chapter, book, details)), layout.contentW - 0.5) as string[];
      storyLines.forEach((line, index) => {
        layout.doc.text(line, centerX, layout.y + index * 0.17, { align: "center" });
      });
      layout.y += storyLines.length * 0.17 + 0.22;
    }

    chapter.pageNumbers.forEach((pageNumber, index) => {
      if (index > 0) newPage(layout);
      const page = book.pages[pageNumber - 1];
      if (!page) return;
      if (index > 0) {
        layout.doc.setFont("helvetica", "bold");
        layout.doc.setFontSize(8);
        layout.doc.setTextColor(...accentOf(layout.design));
        layout.doc.text(`CHAPTER ${chapter.number}  ·  ${chapter.title.toUpperCase()}`, layout.margin, layout.y);
        layout.y += 0.2;
      }
      layout.meta.folios[layout.pageNo] = String(page.pageNumber);
      drawRegisterPageContent(layout, page);
    });
  });
}

function drawRegisterPageContent(layout: Layout, page: MassPage) {
  layout.doc.setFont("helvetica", "bold");
  layout.doc.setFontSize(8);
  layout.doc.setTextColor(...accentOf(layout.design));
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
  const names = page.candidates.map(entryLabel);
  const available = layout.contentBottom - layout.y - 0.39;
  let metrics = notePanelMetrics(layout);
  // A names block in the page editor replaces the printed names block.
  const overlay = (layout.design.pageOverlays ?? []).find(
    (item) => item.key === `register:${page.pageNumber - 1}`
  );
  const customNames = overlay?.elements.some((element) => element.type === "names") ?? false;
  if (!customNames) {
    const atSix = flowHeightAt(layout, names, 6);
    if (metrics && atSix + metrics.panelH > available) {
      // Keep the names at 6 pt or more: the note panel gives way instead.
      metrics = notePanelMetrics(layout, Math.max(0.42, available - atSix));
    }
    drawNameFlow(layout, names, (metrics?.panelH ?? 0) + 0.35);
  }
  drawRegisterPageExtras(layout, metrics);
}

type NotePanelMetrics = {
  accent: [number, number, number];
  heading: string;
  noteLines: string[];
  headingH: number;
  textH: number;
  lineCount: number;
  panelH: number;
  available: number;
};

function notePanelMetrics(layout: Layout, maxHeight = Infinity): NotePanelMetrics | null {
  const { doc, contentW, contentBottom, design } = layout;
  if (!design.showRegisterPageExtras) return null;

  const accent = accentOf(design);
  const heading = clean(design.pageNoteHeading || "Page notes").toUpperCase();
  const noteText = clean(design.pageNoteText);
  doc.setFont(bodyFamily, "normal");
  doc.setFontSize(8.4);
  const noteLines = noteText ? (doc.splitTextToSize(noteText, contentW - 0.28) as string[]) : [];
  const headingH = 0.3;
  let textH = noteLines.length ? noteLines.length * 0.14 + 0.08 : 0;
  const available = contentBottom - layout.y - 0.12;
  // A long note may take no more than a third of the space the names need.
  const panelLimit = Math.max(0.4, Math.min(maxHeight, available * 0.34));
  let lineCount = Math.max(0, Math.min(8, Math.round(Number(design.pageNoteLines) || 0)));
  let panelH = headingH + textH + lineCount * 0.24 + 0.12;

  if (panelH > panelLimit) {
    const roomForText = Math.max(0, panelLimit - headingH - lineCount * 0.24 - 0.12);
    const maxTextLines = Math.max(0, Math.floor((roomForText - 0.08) / 0.14));
    if (noteLines.length > maxTextLines) {
      noteLines.splice(maxTextLines);
      if (noteLines.length) noteLines[noteLines.length - 1] = `${noteLines[noteLines.length - 1]} ...`;
    }
    textH = noteLines.length ? noteLines.length * 0.14 + 0.08 : 0;
    panelH = headingH + textH + lineCount * 0.24 + 0.12;
  }
  if (panelH > panelLimit) {
    lineCount = Math.max(0, Math.floor((panelLimit - headingH - textH - 0.12) / 0.24));
    panelH = headingH + textH + lineCount * 0.24 + 0.12;
  }

  return { accent, heading, noteLines, headingH, textH, lineCount, panelH, available };
}

function drawRegisterPageExtras(layout: Layout, metrics = notePanelMetrics(layout)) {
  const { doc, margin, rightEdge, contentW, contentBottom, design } = layout;
  if (!metrics) return;
  const { accent, heading, noteLines, headingH, textH, lineCount, panelH, available } = metrics;
  if (panelH > available || panelH < 0.35) return;

  const top = contentBottom - panelH;
  // A paper note card, not a plain block: soft fill, hairline border, one accent rule.
  if (design.grayscale || design.printFriendlyPages) doc.setFillColor(255, 255, 255);
  else doc.setFillColor(252, 249, 242);
  doc.roundedRect(margin, top, contentW, panelH, 0.06, 0.06, "F");
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.008);
  doc.roundedRect(margin, top, contentW, panelH, 0.06, 0.06, "S");
  doc.setLineWidth(0.01);
  doc.line(margin + 0.16, top + 0.28, rightEdge - 0.16, top + 0.28);

  let y = top + 0.19;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...accent);
  doc.text(heading, margin + 0.16, y);

  y = top + headingH + (noteLines.length ? 0.03 : 0);
  if (noteLines.length) {
    doc.setFont(bodyFamily, "normal");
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
function wrapNames(
  layout: Layout,
  names: string[],
  size: number,
  width = layout.contentW
): string[][] {
  const { doc } = layout;
  doc.setFont(bodyFamily, "normal");
  doc.setFontSize(size);
  const spaceWidth = doc.getTextWidth(" ");
  const lines: string[][] = [];
  let current: string[] = [];
  let currentWidth = 0;
  for (const name of names) {
    const cleanName = clean(name);
    const nameWidth = doc.getTextWidth(cleanName);
    const nextWidth = currentWidth + (current.length ? spaceWidth : 0) + nameWidth;
    if (current.length && nextWidth > width) {
      lines.push(current);
      current = [cleanName];
      currentWidth = nameWidth;
    } else {
      current.push(cleanName);
      currentWidth = nextWidth;
    }
  }
  if (current.length) lines.push(current);
  return lines;
}

function flowHeightAt(layout: Layout, names: string[], size: number): number {
  return wrapNames(layout, names, size).length * size * 0.0218 + 0.2;
}

function drawNameFlow(layout: Layout, names: string[], reserve = 0) {
  const { doc, margin, contentBottom } = layout;
  const available = contentBottom - layout.y - reserve - 0.04;
  const sizes = [11.5, 11, 10.5, 10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6, 5.5];

  let size = sizes[sizes.length - 1];
  let lineHeight = size * 0.0218;
  let lines = wrapNames(layout, names, size);

  for (const candidateSize of sizes) {
    const candidateLineHeight = candidateSize * 0.0218;
    const candidateLines = wrapNames(layout, names, candidateSize);
    size = candidateSize;
    lineHeight = candidateLineHeight;
    lines = candidateLines;
    // Stop at the largest size that still clears the notes panel.
    if (candidateLines.length * candidateLineHeight + 0.2 <= available) break;
  }

  // Even the smallest size can overflow on a dense 6 x 9 page. Scale down to fit.
  const usedHeight = lines.length * lineHeight + 0.2;
  if (usedHeight > available && available > 0) {
    size = Math.max(5.5, size * (available / usedHeight));
    lineHeight = size * 0.0218;
    lines = wrapNames(layout, names, size);
  }

  doc.setFont(bodyFamily, "normal");
  doc.setFontSize(size);
  doc.setTextColor(52, 48, 42);
  lines.forEach((line, lineIndex) => {
    doc.text(line.join(" "), margin, layout.y + lineIndex * lineHeight, { baseline: "top" });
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

  layout.doc.setFont(bodyFamily, "italic");
  layout.doc.setFontSize(13);
  layout.doc.setTextColor(94, 82, 68);
  layout.doc.text(`The ${massMysteryNoun(book.settings.mystery)} is`, layout.margin, layout.y);
  layout.y += 0.3;
  layout.doc.setFont(bodyFamily, "bold");
  layout.doc.setFontSize(26);
  layout.doc.setTextColor(37, 32, 26);
  layout.doc.text(clean(answer ? entryLabel(answer) : book.answerName), layout.margin, layout.y);
  layout.y += 0.44;
  paragraph(
    layout,
    `Page ${answerPage?.pageNumber ?? "?"}${answerChapter ? `  ·  Chapter ${answerChapter.number}: ${answerChapter.title}` : ""}`,
    { size: 10.5, color: [94, 82, 68], lineHeight: 1.3, gap: 0.1 }
  );
  paragraph(layout, `${book.clues.length} questions leave exactly one ${massThemeInfo(book.settings.theme).one} standing.`, {
    size: 9.5,
    color: [94, 82, 68],
    style: "italic",
    lineHeight: 1.3,
    gap: 0.2,
  });

  if (layout.design.sideCases) {
    layout.y += 0.12;
    rule(layout);
    paragraph(layout, "Side cases", { size: 10.5, style: "bold", gap: 0.1 });
    sideCasePuzzles(book).forEach((puzzle) => {
      ensure(layout, 1);
      paragraph(layout, `${puzzle.label}. ${puzzle.title}`, { size: 9.4, style: "bold", gap: 0.05 });
      puzzle.answer.forEach((line) => {
        paragraph(layout, line, { size: 8.8, color: [52, 48, 42], lineHeight: 1.35, gap: 0.03 });
      });
      layout.y += 0.12;
    });
  }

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
      layout.doc.setTextColor(...accentOf(layout.design));
      layout.doc.text(`${clue.number}.`, layout.margin, layout.y);
      layout.doc.setFont(bodyFamily, "normal");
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

function drawChallenge(layout: Layout, book: MassEliminationBook) {
  const { design, doc, margin, rightEdge } = layout;
  if (!design.showChallenge) return;
  newPage(layout);
  layout.meta.pages["challenge"] = layout.pageNo;
  sectionLabel(layout, "Your turn");
  setFont(doc, 26, "bold");
  doc.setTextColor(37, 32, 26);
  doc.text(clean(design.challengeHeading || "Challenge to the reader"), margin, layout.y);
  layout.y += 0.46;
  paragraph(layout, design.challengeText, { size: 10.5, lineHeight: 1.45, gap: 0.35 });

  const fields = ["The answer is", "Printed on page", "Chapter"];
  fields.forEach((label) => {
    ensure(layout, 0.55);
    doc.setFont(bodyFamily, "italic");
    doc.setFontSize(12);
    doc.setTextColor(37, 32, 26);
    doc.text(clean(label), margin, layout.y);
    doc.setDrawColor(120, 108, 92);
    doc.setLineWidth(0.008);
    doc.line(margin + 1.5, layout.y + 0.02, rightEdge, layout.y + 0.02);
    layout.y += 0.48;
  });

  layout.y += 0.2;
  paragraph(
    layout,
    "The answer key starts on the next page. Do not turn the page until you have written your three answers.",
    { size: 8.6, color: [124, 116, 101], style: "italic", lineHeight: 1.3, gap: 0.1 }
  );
}

function drawEpilogue(layout: Layout, book: MassEliminationBook) {
  const { design, doc, margin } = layout;
  if (!design.showEpilogue) return;
  newPage(layout);
  layout.meta.pages["epilogue"] = layout.pageNo;
  sectionLabel(layout, "After the case");
  setFont(doc, 25, "bold");
  doc.setTextColor(37, 32, 26);
  doc.text(clean(design.epilogueHeading || "Epilogue"), margin, layout.y);
  layout.y += 0.5;

  const place = book.chapters.find((chapter) => chapter.hasPlace)?.place ?? "final";
  const answer = book.candidates.find((item) => item.id === book.answerId);
  const text = design.epilogueText
    .replace(/\{name\}/g, answer ? entryLabel(answer) : book.answerName)
    .replace(/\{noun\}/g, massMysteryNoun(book.settings.mystery))
    .replace(/\{place\}/g, place);
  paragraph(layout, text, { size: 11, lineHeight: 1.6, gap: 0.3 });
  layout.y += 0.4;
  rule(layout);
  paragraph(layout, "Case file closed.", { size: 9, style: "italic", color: [124, 116, 101], gap: 0.1 });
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

function drawExtraBlock(layout: Layout, block: MassExtraBlock) {
  const { doc, margin, rightEdge, design } = layout;
  const accent = accentOf(design);
  const width = rightEdge - margin;

  if (block.type === "divider") {
    ensure(layout, 0.4);
    layout.y += 0.12;
    doc.setDrawColor(...accent);
    doc.setLineWidth(0.01);
    doc.line(margin, layout.y, rightEdge, layout.y);
    layout.y += 0.28;
    return;
  }

  if (block.type === "quote") {
    const text = block.text.trim();
    if (!text) return;
    const lines = doc.splitTextToSize(clean(text), width - 0.3) as string[];
    const lineHeight = 0.24;
    const sourceHeight = block.source.trim() ? 0.3 : 0;
    ensure(layout, lines.length * lineHeight + sourceHeight + 0.2);
    doc.setFillColor(...accent);
    doc.rect(margin, layout.y - 0.05, 0.035, lines.length * lineHeight + sourceHeight, "F");
    setFont(doc, 11, "italic");
    doc.setTextColor(52, 48, 42);
    lines.forEach((line, index) => doc.text(line, margin + 0.2, layout.y + index * lineHeight));
    layout.y += lines.length * lineHeight;
    if (block.source.trim()) {
      setFont(doc, 8.5, "normal");
      doc.setTextColor(124, 116, 101);
      doc.text(clean(`- ${block.source.trim()}`), margin + 0.2, layout.y + 0.18);
      layout.y += 0.26;
    }
    layout.y += 0.22;
    return;
  }

  if (block.type === "clue") {
    const lines = block.text.trim()
      ? (doc.splitTextToSize(clean(block.text.trim()), width - 0.5) as string[])
      : [];
    const titleHeight = block.title.trim() ? 0.3 : 0;
    const height = 0.4 + titleHeight + lines.length * 0.23 + block.lines * 0.28 + 0.2;
    ensure(layout, height);
    doc.setFillColor(251, 247, 238);
    doc.setDrawColor(...accent);
    doc.setLineWidth(0.012);
    doc.roundedRect(margin, layout.y - 0.04, width, height, 0.08, 0.08, "FD");
    let cursor = layout.y + 0.2;
    if (block.title.trim()) {
      setFont(doc, 11, "bold");
      doc.setTextColor(37, 32, 26);
      doc.text(clean(block.title.trim()), margin + 0.25, cursor);
      cursor += 0.3;
    }
    if (lines.length) {
      setFont(doc, 9.8, "normal");
      doc.setTextColor(52, 48, 42);
      lines.forEach((line) => {
        doc.text(line, margin + 0.25, cursor);
        cursor += 0.23;
      });
    }
    doc.setDrawColor(209, 196, 175);
    doc.setLineWidth(0.005);
    for (let index = 0; index < block.lines; index += 1) {
      cursor += 0.12;
      doc.line(margin + 0.25, cursor, rightEdge - 0.25, cursor);
      cursor += 0.16;
    }
    layout.y += height + 0.22;
    return;
  }

  if (block.type === "image") {
    if (!block.src) return;
    try {
      const properties = doc.getImageProperties(block.src);
      const maxHeight = 3.6;
      const scale = Math.min(width / properties.width, maxHeight / properties.height);
      const imageWidth = properties.width * scale;
      const imageHeight = properties.height * scale;
      ensure(layout, imageHeight + (block.caption.trim() ? 0.45 : 0.2));
      const imageX = margin + (width - imageWidth) / 2;
      const format = block.src.startsWith("data:image/png") ? "PNG" : "JPEG";
      doc.addImage(block.src, format, imageX, layout.y, imageWidth, imageHeight, undefined, "FAST");
      layout.y += imageHeight + 0.12;
      if (block.caption.trim()) {
        setFont(doc, 8.5, "italic");
        doc.setTextColor(124, 116, 101);
        const caption = doc.splitTextToSize(clean(block.caption.trim()), width) as string[];
        caption.slice(0, 2).forEach((line) => {
          doc.text(line, margin, layout.y);
          layout.y += 0.18;
        });
      }
      layout.y += 0.2;
    } catch {
      // A broken image must not stop the book export.
    }
    return;
  }

  if (block.text.trim()) {
    paragraph(layout, block.text, { size: 10.5, lineHeight: 1.55, gap: 0.26 });
  }
}

function elementInk(design: MassBookDesign, hex: string): [number, number, number] {
  const rgb = hexToRgb(hex);
  if (!design.grayscale) return rgb;
  const gray = Math.round(rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114);
  return [gray, gray, gray];
}

/** Font ids that this PDF already embedded, per document. */
const embeddedFonts = new WeakMap<Doc, Set<string>>();

/** Add the author's font files to the PDF. A file the PDF engine cannot read is skipped. */
function embedCustomFonts(doc: Doc, design: MassBookDesign) {
  const ready = new Set<string>();
  for (const font of design.pageFonts ?? []) {
    try {
      const comma = font.src.indexOf(",");
      if (comma < 0) continue;
      doc.addFileToVFS(font.fileName, font.src.slice(comma + 1));
      doc.addFont(font.fileName, font.id, "normal");
      ready.add(font.id);
    } catch {
      // Fall back to the book font when the file is not a font the PDF engine can use.
    }
  }
  embeddedFonts.set(doc, ready);
}

/** Dash pattern in inches for a dashed or dotted rule. */
function dashPattern(element: MassPageElement): number[] | null {
  if (element.dash === "dashed") return [3 / 72, 2 / 72];
  if (element.dash === "dotted") return [0.8 / 72, 2 / 72];
  return null;
}

/** Draw the register names as one flowing block inside an item box. */
function drawNamesElement(layout: Layout, element: MassPageElement, names: string[]) {
  const { doc, trimX, trimY, trimW, trimH, design } = layout;
  if (names.length === 0) return;
  const x = trimX + (element.x / 100) * trimW;
  const y = trimY + (element.y / 100) * trimH;
  const w = (element.w / 100) * trimW;
  const h = (element.h / 100) * trimH;
  const size = element.fontSize ?? 7;
  const lineStep = (size * (element.lineHeight ?? 1.35)) / 72;
  const pad = 0.05;
  const lines = wrapNames(layout, names, size, Math.max(0.2, w - pad * 2));
  const maxLines = Math.max(1, Math.floor((h - pad * 2) / lineStep));
  if (element.fill) {
    doc.setFillColor(...elementInk(design, element.fill));
    doc.rect(x, y, w, h, "F");
  }
  const customFont =
    element.fontId && embeddedFonts.get(doc)?.has(element.fontId) ? element.fontId : null;
  if (customFont) {
    doc.setFont(customFont, "normal");
    doc.setFontSize(size);
  } else {
    setFont(doc, size, element.bold ? "bold" : "normal", element.fontFamily ?? bodyFamily);
  }
  if (element.highlight) {
    doc.setFillColor(...elementInk(design, element.highlight));
    doc.rect(x, y, w, h, "F");
  }
  doc.setTextColor(...elementInk(design, element.color ?? "#34302a"));
  const align = element.align ?? "left";
  const textX = align === "center" ? x + w / 2 : align === "right" ? x + w - pad : x + pad;
  lines.slice(0, maxLines).forEach((line, index) => {
    doc.text(line.join(" "), textX, y + pad + size / 72 + index * lineStep, { align });
  });
}

/** Draw one placed item at its page position. */
function drawPageElement(layout: Layout, element: MassPageElement, names: string[] = []) {
  const { doc, trimX, trimY, trimW, trimH, design } = layout;
  if (element.type === "names") {
    drawNamesElement(layout, element, names);
    return;
  }
  const x = trimX + (element.x / 100) * trimW;
  const y = trimY + (element.y / 100) * trimH;
  const w = (element.w / 100) * trimW;
  const h = (element.h / 100) * trimH;
  /* A box or image on the page edge runs on into the bleed area. */
  const bleed = layout.bleed;
  let bx = x;
  let by = y;
  let bw = w;
  let bh = h;
  if (bleed > 0) {
    if (element.x <= 0.01) {
      bx -= bleed;
      bw += bleed;
    }
    if (element.x + element.w >= 99.99) bw += bleed;
    if (element.y <= 0.01) {
      by -= bleed;
      bh += bleed;
    }
    if (element.y + element.h >= 99.99) bh += bleed;
  }

  if (element.type === "box") {
    const fill = element.fill ? elementInk(design, element.fill) : null;
    const border = element.borderColor ? elementInk(design, element.borderColor) : null;
    if (!fill && !border) return;
    if (fill) doc.setFillColor(...fill);
    if (border) {
      doc.setDrawColor(...border);
      doc.setLineWidth((element.strokeWidth ?? 1) / 72);
    }
    const dash = border ? dashPattern(element) : null;
    if (dash) doc.setLineDashPattern(dash, 0);
    const radius = (element.radius ?? 0) / 72;
    doc.roundedRect(bx, by, bw, bh, radius, radius, fill && border ? "FD" : fill ? "F" : "S");
    if (dash) doc.setLineDashPattern([], 0);
    return;
  }

  if (element.type === "line") {
    doc.setDrawColor(...elementInk(design, element.color ?? design.accentColor));
    doc.setLineWidth((element.strokeWidth ?? 1) / 72);
    const dash = dashPattern(element);
    if (dash) doc.setLineDashPattern(dash, 0);
    doc.line(x, y + h / 2, x + w, y + h / 2);
    if (dash) doc.setLineDashPattern([], 0);
    return;
  }

  if (element.type === "image") {
    if (!element.src) return;
    try {
      const properties = doc.getImageProperties(element.src);
      const scale = Math.min(w / properties.width, h / properties.height);
      const imageW = properties.width * scale;
      const imageH = properties.height * scale;
      const format = element.src.startsWith("data:image/png") ? "PNG" : "JPEG";
      doc.addImage(
        element.src,
        format,
        bx + (bw - imageW) / 2,
        by + (bh - imageH) / 2,
        imageW,
        imageH,
        undefined,
        "FAST"
      );
    } catch {
      // A broken image must not stop the book export.
    }
    return;
  }

  const text = clean(element.text ?? "");
  if (!text.trim()) return;
  const size = element.fontSize ?? 12;
  const lineStep = (size * (element.lineHeight ?? 1.35)) / 72;
  const pad = 0.05;
  const maxLines = Math.max(1, Math.floor((h - pad * 2) / lineStep));
  const lines = (
    doc.splitTextToSize(text, Math.max(0.2, w - pad * 2)) as string[]
  ).slice(0, maxLines);
  const style =
    element.bold && element.italic
      ? "bolditalic"
      : element.bold
        ? "bold"
        : element.italic
          ? "italic"
          : "normal";
  const customFont =
    element.fontId && embeddedFonts.get(doc)?.has(element.fontId) ? element.fontId : null;
  if (customFont) {
    doc.setFont(customFont, "normal");
    doc.setFontSize(size);
  } else {
    setFont(doc, size, style, element.fontFamily ?? bodyFamily);
  }

  if (element.highlight) {
    doc.setFillColor(...elementInk(design, element.highlight));
    doc.rect(x, y, w, h, "F");
  }

  const align = element.align ?? "left";
  const valign = element.valign ?? "top";
  const blockHeight = lines.length * lineStep;
  let top = y + pad;
  if (valign === "middle") top = y + Math.max(pad, (h - blockHeight) / 2);
  if (valign === "bottom") top = y + Math.max(pad, h - blockHeight - pad);

  doc.setTextColor(...elementInk(design, element.color ?? "#25201a"));
  const textX = align === "center" ? x + w / 2 : align === "right" ? x + w - pad : x + pad;
  lines.forEach((line, index) => {
    doc.text(line, textX, top + size / 72 + index * lineStep, { align });
  });
}

/** Fill a page colour, and run it into the bleed area so a cut shift shows no white strip. */
function fillPageBackground(layout: Layout, color: string) {
  const { doc, trimX, trimY, trimW, trimH, design } = layout;
  doc.setFillColor(...elementInk(design, color));
  if (layout.bleed > 0) {
    doc.rect(0, 0, layout.pageW, layout.pageH, "F");
  } else {
    doc.rect(trimX, trimY, trimW, trimH, "F");
  }
}

/** Items the author placed on top of one printed page. */
function drawOverlayOnPage(layout: Layout, overlay: MassPageOverlay, names: string[] = []) {
  const { doc, design } = layout;
  if (overlay.background) {
    fillPageBackground(layout, overlay.background);
  }
  for (const element of overlay.elements) {
    const alpha = element.opacity ?? 1;
    if (alpha < 1) doc.setGState(new GState({ opacity: alpha }));
    drawPageElement(layout, element, names);
    if (alpha < 1) doc.setGState(new GState({ opacity: 1 }));
  }
}

/** Draw every page overlay after the book content, so it prints on top. */
function drawPageOverlays(
  layout: Layout,
  slots: Record<string, { page: number; pages: number }>,
  book: MassEliminationBook
) {
  const overlays = layout.design.pageOverlays ?? [];
  if (overlays.length === 0) return;
  const total = layout.doc.getNumberOfPages();
  for (const overlay of overlays) {
    const match = /^([a-z][a-z-]{0,20}):(\d{1,2})$/.exec(overlay.key);
    if (!match) continue;
    const slot = slots[match[1]!];
    const offset = Number(match[2]);
    if (!slot || offset >= slot.pages) continue;
    layout.doc.setPage(slot.page + offset);
    const names =
      match[1] === "register"
        ? (book.pages[offset]?.candidates.map(entryLabel) ?? [])
        : [];
    drawOverlayOnPage(layout, overlay, names);
  }
  layout.doc.setPage(total);
}

/** Print a designed page: free-placed text, pictures, rules and boxes. */
function drawExtraElements(layout: Layout, page: MassExtraPage) {
  const { doc } = layout;
  const background = page.background ?? "";
  if (background) {
    fillPageBackground(layout, background);
  }
  for (const element of page.elements ?? []) {
    const alpha = element.opacity ?? 1;
    if (alpha < 1) doc.setGState(new GState({ opacity: alpha }));
    drawPageElement(layout, element);
    if (alpha < 1) doc.setGState(new GState({ opacity: 1 }));
  }
}

function drawExtraPage(layout: Layout, page: MassExtraPage) {
  newPage(layout);
  if (page.kind === "blank") return;
  if (page.kind === "text" && (page.elements ?? []).length > 0) {
    drawExtraElements(layout, page);
    return;
  }
  const { doc, margin, rightEdge } = layout;
  sectionLabel(layout, page.placement === "front" ? "Front matter" : "Back matter");
  setFont(doc, 24, "bold");
  doc.setTextColor(37, 32, 26);
  const heading = page.heading.trim() || (page.kind === "notes" ? "Notes" : "A note");
  const lines = doc.splitTextToSize(clean(heading), rightEdge - margin) as string[];
  const shown = lines.slice(0, 3);
  shown.forEach((line, index) => doc.text(line, margin, layout.y + index * 0.36));
  layout.y += shown.length * 0.36 + 0.2;
  if (page.kind === "notes") {
    doc.setDrawColor(209, 196, 175);
    doc.setLineWidth(0.006);
    for (let index = 0; index < 20; index += 1) {
      doc.line(margin, layout.y, rightEdge, layout.y);
      layout.y += 0.34;
    }
    return;
  }
  if (page.blocks.length > 0) {
    page.blocks.forEach((block) => drawExtraBlock(layout, block));
    return;
  }
  if (page.body.trim()) {
    paragraph(layout, page.body, { size: 10.5, lineHeight: 1.55, gap: 0.22 });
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
  const accent = accentOf(design);
  const centerX = trimX + trimW / 2;
  if (design.grayscale || design.printFriendlyPages) doc.setFillColor(255, 255, 255);
  else doc.setFillColor(247, 243, 234);
  doc.rect(0, 0, pageW, pageH, "F");
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.03);
  doc.rect(frameLeft, frameTop, frameWidth, frameHeight, "S");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...accent);
  doc.text(coverLabel(book), centerX, pageH * 0.2, { align: "center" });
  doc.setFont(bodyFamily, "bold");
  doc.setFontSize(30);
  doc.setTextColor(37, 32, 26);
  const title = doc.splitTextToSize(clean(book.title), contentW) as string[];
  title.slice(0, 3).forEach((line, index) => {
    doc.text(line, centerX, pageH * 0.34 + index * 0.4, { align: "center" });
  });
  doc.setFont(bodyFamily, "italic");
  doc.setFontSize(14);
  doc.setTextColor(94, 82, 68);
  doc.text(clean(design.answerKeyHeading || "Answer key"), centerX, pageH * 0.57, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(clean(`${formatNumber(book.quality.totals.candidates)} names  ·  ${book.clues.length} questions`), centerX, pageH * 0.66, {
    align: "center",
  });
}

const KDP_PAPER_THICKNESS = 0.002252;

function wrapGeometry(totalPages: number, trimW: number, trimH: number) {
  const spine = Math.max(0.08, totalPages * KDP_PAPER_THICKNESS);
  return {
    spine,
    pageW: KDP_BLEED * 2 + trimW * 2 + spine,
    pageH: trimH + KDP_BLEED * 2,
    backX: KDP_BLEED,
    spineX: KDP_BLEED + trimW,
    frontX: KDP_BLEED + trimW + spine,
    trimY: KDP_BLEED,
  };
}

function drawWrapFront(
  doc: Doc,
  book: MassEliminationBook,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: [number, number, number]
) {
  const design = book.settings.design;
  const modern = design.coverStyle === "modern";
  const gx = modern ? x + 0.62 : x + 0.5;
  const gw = modern ? w - 1.1 : w - 1;
  const centerX = x + w / 2;

  if (modern) {
    doc.setFillColor(...accent);
    doc.rect(x + 0.3, y + 0.55, 0.09, h - 1.1, "F");
  } else if (design.coverStyle === "classic") {
    doc.setDrawColor(...accent);
    doc.setLineWidth(0.022);
    doc.rect(x + 0.38, y + 0.38, w - 0.76, h - 0.76, "S");
    doc.setLineWidth(0.007);
    doc.rect(x + 0.46, y + 0.46, w - 0.92, h - 0.92, "S");
  } else {
    doc.setDrawColor(...accent);
    doc.setLineWidth(0.008);
    doc.rect(x + 0.5, y + 0.5, w - 1, h - 1, "S");
  }

  const align: "left" | "center" = modern ? "left" : "center";
  const textX = modern ? gx : centerX;
  const labelY = y + h * 0.11;
  const titleY = y + h * (modern ? 0.24 : 0.29);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...accent);
  doc.text(coverLabel(book), textX, labelY, { align });

  doc.setFont(bodyFamily, "bold");
  doc.setTextColor(32, 28, 24);
  // Shrink a long title until it fits in five lines, so no word is lost.
  const titleSizes = [32, 29, 26, 23, 20, 17];
  let titleSize = titleSizes[titleSizes.length - 1];
  let titleLines: string[] = [];
  for (const size of titleSizes) {
    doc.setFontSize(size);
    titleSize = size;
    titleLines = doc.splitTextToSize(clean(book.title), gw) as string[];
    if (titleLines.length <= 5) break;
  }
  doc.setFontSize(titleSize);
  const titleStep = (titleSize * 1.21) / 72;
  titleLines.forEach((line, index) => {
    doc.text(line, textX, titleY + index * titleStep, { align });
  });
  const titleBottom = titleY + Math.max(0, titleLines.length - 1) * titleStep;

  doc.setFont(bodyFamily, "italic");
  doc.setFontSize(14);
  doc.setTextColor(90, 80, 68);
  const subtitleLines = doc.splitTextToSize(
    clean(book.subtitle || massThemeInfo(book.settings.theme).tagline),
    gw
  ) as string[];
  const shownSubtitle = subtitleLines.slice(0, 3);
  const subtitleY = Math.max(y + h * (modern ? 0.5 : 0.55), titleBottom + 0.38);
  shownSubtitle.forEach((line, index) => {
    doc.text(line, textX, subtitleY + index * 0.24, { align });
  });
  const subtitleBottom = subtitleY + Math.max(0, shownSubtitle.length - 1) * 0.24;

  const ruleY = Math.max(y + h * (modern ? 0.58 : 0.665), subtitleBottom + 0.3);
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.018);
  const ruleHalf = gw * 0.32;
  doc.line(modern ? gx : centerX - ruleHalf, ruleY, modern ? gx + ruleHalf * 2 : centerX + ruleHalf, ruleY);

  const statsY = Math.max(y + h * (modern ? 0.64 : 0.725), ruleY + 0.36);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(90, 80, 68);
  doc.text(
    clean(
      `${formatNumber(book.quality.totals.candidates)} ${massThemeInfo(book.settings.theme).many} · ${book.clues.length} questions · answer key inside`
    ),
    textX,
    statsY,
    { align }
  );

  const taglineY = Math.max(y + h * (modern ? 0.7 : 0.785), statsY + 0.4);
  doc.setFont(bodyFamily, "italic");
  doc.setFontSize(11.5);
  doc.text(clean(design.coverTagline || massThemeInfo(book.settings.theme).tagline), textX, taglineY, {
    align,
  });

  doc.setFont(bodyFamily, "normal");
  doc.setFontSize(12);
  doc.setTextColor(32, 28, 24);
  doc.text(clean(book.author || "TryTools Press"), textX, y + h - 0.85, { align });
}

function drawWrapBack(
  doc: Doc,
  book: MassEliminationBook,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: [number, number, number]
) {
  const gx = x + 0.55;
  const gw = w - 1.1;

  doc.setDrawColor(...accent);
  doc.setLineWidth(0.012);
  doc.line(gx, y + 1.2, gx + gw, y + 1.2);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...accent);
  doc.text(coverLabel(book), gx, y + 0.92);

  doc.setFont(bodyFamily, "bold");
  doc.setFontSize(21);
  doc.setTextColor(32, 28, 24);
  const titleLines = doc.splitTextToSize(clean(book.title), gw) as string[];
  let cursor = y + 1.7;
  titleLines.slice(0, 3).forEach((line, index) => {
    doc.text(line, gx, cursor + index * 0.32);
  });
  cursor += Math.min(3, titleLines.length) * 0.32 + 0.32;

  doc.setFont(bodyFamily, "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(58, 52, 44);
  const blurb = doc.splitTextToSize(clean(book.description || book.settings.description), gw) as string[];
  const maxLines = Math.max(3, Math.floor((y + h - 2.4 - cursor) / 0.19));
  blurb.slice(0, maxLines).forEach((line, index) => {
    doc.text(line, gx, cursor + index * 0.19);
  });
  cursor += Math.min(blurb.length, maxLines) * 0.19 + 0.32;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...accent);
  doc.text("INSIDE THIS BOOK", gx, cursor);
  cursor += 0.24;

  doc.setFont(bodyFamily, "normal");
  doc.setFontSize(9.6);
  doc.setTextColor(58, 52, 44);
  const theme = massThemeInfo(book.settings.theme);
  const bullets = [
    `${formatNumber(book.quality.totals.candidates)} ${theme.many} across ${book.pages.length} ${theme.register} pages`,
    `${book.clues.length} fair-play questions, every one true for the answer`,
    "The answer key and a rule-out audit at the back",
  ];
  bullets.forEach((item, index) => {
    doc.text(`- ${clean(item)}`, gx, cursor + index * 0.22);
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.4);
  doc.setTextColor(124, 116, 101);
  doc.text(clean(book.author || "TryTools Press"), gx, y + h - 0.7);
  doc.text("Made with TryTools", gx, y + h - 0.48);

  const barcodeX = x + w - 0.3 - 2;
  const barcodeY = y + h - 0.3 - 1.2;
  doc.setFillColor(255, 255, 255);
  doc.rect(barcodeX, barcodeY, 2, 1.2, "F");
}

function drawWrapSpine(
  doc: Doc,
  book: MassEliminationBook,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: [number, number, number]
) {
  doc.setFillColor(...accent);
  doc.rect(x, y, w, h, "F");
  if (w < 0.22) return;

  const title = clean(book.title).toUpperCase();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(Math.max(6.5, Math.min(10, w * 46)));
  doc.setTextColor(255, 255, 255);
  const width = doc.getTextWidth(title);
  doc.text(title, x + w / 2, y + h / 2 + width / 2, { angle: 90 });
}

/** A print-ready KDP wrap: back cover, spine and front cover, with bleed. */
export async function massEliminationCoverPdf(book: MassEliminationBook): Promise<Doc> {
  const isKdp = book.settings.design.printPreset === "kdp-6x9";
  const trimW = isKdp ? KDP_TRIM_W : PAGE_W;
  const trimH = isKdp ? KDP_TRIM_H : PAGE_H;
  const interior = await massEliminationPdf(book);
  const totalPages = interior.getNumberOfPages();
  const geo = wrapGeometry(totalPages, trimW, trimH);
  const { jsPDF: JsPdf } = await import("jspdf");
  const doc = new JsPdf({
    unit: "in",
    format: [geo.pageW, geo.pageH],
    orientation: "landscape",
    compress: true,
  });
  doc.setProperties({
    title: `${book.title} - Cover`,
    subject: "Mass elimination mystery cover",
    author: book.author || "TryTools",
    creator: "TryTools Mass Elimination Studio",
  });

  const accent = accentOf(book.settings.design);
  setBodyFamily(book.settings.design);
  if (book.settings.design.grayscale) doc.setFillColor(250, 250, 250);
  else doc.setFillColor(250, 247, 240);
  doc.rect(0, 0, geo.pageW, geo.pageH, "F");
  drawWrapBack(doc, book, geo.backX, geo.trimY, trimW, trimH, accent);
  drawWrapSpine(doc, book, geo.spineX, geo.trimY, geo.spine, trimH, accent);
  drawWrapFront(doc, book, geo.frontX, geo.trimY, trimW, trimH, accent);
  return doc;
}

export async function downloadMassEliminationCoverPdf(
  book: MassEliminationBook,
  options: { fileName?: string } = {}
): Promise<void> {
  const doc = await massEliminationCoverPdf(book);
  const base = (options.fileName || book.title || "mass-elimination-mystery")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  doc.save(`${base || "mass-elimination-mystery"}-cover.pdf`);
}

async function buildPdf(
  book: MassEliminationBook,
  options: { answersOnly?: boolean } = {}
): Promise<{ doc: Doc; slots: Record<string, { page: number; pages: number }> }> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const dims = printDimensions(book.settings.design);
  setBodyFamily(book.settings.design);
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
  embedCustomFonts(doc, book.settings.design);

  const estimatedTotalPages = book.pages.length + (options.answersOnly ? 2 : 10);
  const layout = createLayout(doc, book.title, book.settings.design, estimatedTotalPages);
  /** First printed page and page count of each section, so items follow it. */
  const slots: Record<string, { page: number; pages: number }> = {};
  const section = (key: string, run: () => void) => {
    const before = doc.getNumberOfPages();
    run();
    const after = doc.getNumberOfPages();
    const pages = Math.max(1, after - before);
    slots[key] = { page: after - pages + 1, pages };
  };

  if (options.answersOnly) {
    drawAnswerCover(layout, book);
    drawAnswerKey(layout, book);
  } else {
    section("cover", () => drawCover(layout, book));
    let frontExtra = 0;
    for (const page of book.settings.design.extraPages ?? []) {
      if (page.placement === "front") {
        const key = `extra-front:${frontExtra}`;
        frontExtra += 1;
        section(key, () => drawExtraPage(layout, page));
      }
    }
    section("copyright", () => drawCopyright(layout, book));
    section("toc", () => drawToc(layout, book));
    section("case-file", () => drawCaseFile(layout, book));
    section("cast-cards", () => drawCastCards(layout, book));
    section("how-to", () => drawHowToSolve(layout, book));
    section("worked-example", () => drawWorkedExample(layout));
    section("clues-title", () => drawCluesTitle(layout, book));
    section("questions", () => drawQuestions(layout, book));
    section("evidence-cards", () => drawEvidenceCards(layout, book));
    section("side-case", () => drawSideCases(layout, book));
    section("register", () => drawRegister(layout, book));
    section("challenge", () => drawChallenge(layout, book));
    section("answer", () => drawAnswerKey(layout, book));
    section("epilogue", () => drawEpilogue(layout, book));
    section("notes", () => drawNotesPage(layout));
    section("back", () => drawBackMatter(layout, book));
    let backExtra = 0;
    for (const page of book.settings.design.extraPages ?? []) {
      if (page.placement === "back") {
        const key = `extra-back:${backExtra}`;
        backExtra += 1;
        section(key, () => drawExtraPage(layout, page));
      }
    }
  }
  drawFooter(layout);
  drawPageOverlays(layout, slots, book);
  return { doc, slots };
}

export async function massEliminationPdf(
  book: MassEliminationBook,
  options: { answersOnly?: boolean } = {}
): Promise<Doc> {
  return (await buildPdf(book, options)).doc;
}

/** A full PDF plus its page count and section start pages, for the page editor. */
export async function massEliminationPdfPreview(book: MassEliminationBook): Promise<{
  bytes: ArrayBuffer;
  pages: number;
  slots: Record<string, { page: number; pages: number }>;
}> {
  const { doc, slots } = await buildPdf(book);
  return {
    bytes: doc.output("arraybuffer") as ArrayBuffer,
    pages: doc.getNumberOfPages(),
    slots,
  };
}

/** Trim sizes, shared with the worksheet builder. */
export { WORKSHEET_SIZES } from "./worksheet";
export type { WorksheetPageSize } from "./worksheet";

export type WorksheetPage = { elements: MassPageElement[]; background?: string };

type WorksheetOptions = {
  pageSize?: WorksheetPageSize;
  bleed?: boolean;
  pageNumbers?: boolean;
  footer?: string;
  firstPageRecto?: boolean;
};

/** Print worksheet pages from free-placed items. */
export async function worksheetPdf(
  pages: WorksheetPage[],
  design: MassBookDesign,
  options: WorksheetOptions = {}
): Promise<Doc> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const size = WORKSHEET_SIZES[options.pageSize ?? "letter"];
  /* Bleed grows the printed page on the top, bottom and outside edges. */
  const bleed = options.bleed ? KDP_BLEED : 0;
  const pageW = size.width + bleed;
  const pageH = size.height + bleed * 2;
  setBodyFamily(design);
  const doc = new JsPdf({
    unit: "in",
    format: [pageW, pageH],
    orientation: "portrait",
    compress: true,
  });
  doc.setProperties({ title: "Worksheet", creator: "TryTools Worksheet Builder" });
  embedCustomFonts(doc, design);
  const layout = createLayout(doc, "Worksheet", design, 1);
  layout.trimW = size.width;
  layout.trimH = size.height;
  pages.forEach((page, pageIndex) => {
    if (pageIndex > 0) doc.addPage([pageW, pageH], "portrait");
    layout.pageW = pageW;
    layout.pageH = pageH;
    layout.bleed = bleed;
    /* Odd pages carry the bleed on the right, even pages on the left. */
    const recto =
      options.firstPageRecto === false ? pageIndex % 2 === 1 : pageIndex % 2 === 0;
    layout.trimX = bleed > 0 && !recto ? bleed : 0;
    layout.trimY = bleed;
    doc.setFillColor(...elementInk(design, page.background || "#ffffff"));
    doc.rect(0, 0, pageW, pageH, "F");
    for (const element of page.elements) {
      const alpha = element.opacity ?? 1;
      if (alpha < 1) doc.setGState(new GState({ opacity: alpha }));
      drawPageElement(layout, element);
      if (alpha < 1) doc.setGState(new GState({ opacity: 1 }));
    }
    /* The page number and the footer sit in the bottom margin. */
    const footerText = (options.footer ?? "").trim();
    if (options.pageNumbers || footerText) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(105, 105, 105);
      const lineY = layout.trimY + size.height - 0.32;
      if (footerText) doc.text(footerText.slice(0, 120), layout.trimX + 0.45, lineY);
      if (options.pageNumbers) {
        doc.text(String(pageIndex + 1), layout.trimX + size.width / 2, lineY, {
          align: "center",
        });
      }
    }
  });
  return doc;
}

export async function downloadWorksheetPdf(
  pages: WorksheetPage[],
  design: MassBookDesign,
  options: WorksheetOptions & { fileName?: string } = {}
): Promise<void> {
  const doc = await worksheetPdf(pages, design, options);
  doc.save(options.fileName || "worksheet.pdf");
}

/** A page with 1 inch marks, to check a printer and the Amazon safe area. */
export async function worksheetTestPagePdf(
  options: { pageSize?: WorksheetPageSize } = {}
): Promise<Doc> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const size = WORKSHEET_SIZES[options.pageSize ?? "letter"];
  const doc = new JsPdf({
    unit: "in",
    format: [size.width, size.height],
    orientation: "portrait",
    compress: true,
  });
  doc.setProperties({ title: "Worksheet print test", creator: "TryTools Worksheet Builder" });
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, size.width, size.height, "F");

  doc.setTextColor(30, 30, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Print test page", 0.5, 0.62);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Print at 100% (actual size). The marks are 1 inch apart.", 0.5, 0.88);

  doc.setDrawColor(20, 20, 20);
  doc.setLineWidth(0.01);
  doc.rect(0.5, 1.15, 1, 1, "S");
  doc.setFontSize(8);
  doc.text("1 inch", 0.5, 2.35);

  doc.setFontSize(7);
  doc.setLineWidth(0.006);
  for (let x = 1; x < size.width; x += 1) {
    doc.line(x, 0, x, 0.14);
    doc.text(String(x), x + 0.02, 0.28);
  }
  for (let y = 1; y < size.height; y += 1) {
    doc.line(0, y, 0.14, y);
    doc.text(String(y), 0.03, y - 0.04);
  }

  const insets = marginInsetsFor(0, AMAZON_MIN_PAGES, size, true);
  const left = (insets.left / 100) * size.width;
  const right = (insets.right / 100) * size.width;
  const top = (insets.top / 100) * size.height;
  const bottom = (insets.bottom / 100) * size.height;
  doc.setDrawColor(200, 0, 120);
  doc.setLineWidth(0.012);
  doc.setLineDashPattern([0.06, 0.04], 0);
  doc.rect(left, top, size.width - left - right, size.height - top - bottom, "S");
  doc.setLineDashPattern([], 0);
  doc.setTextColor(120, 0, 70);
  doc.setFontSize(8);
  doc.text("Amazon safe area", left + 0.1, top + 0.22);

  doc.setTextColor(80, 80, 80);
  doc.setFontSize(8);
  doc.text(`${size.label} · ${size.detail}`, 0.5, size.height - 0.5);
  return doc;
}

export async function downloadWorksheetTestPage(
  options: { pageSize?: WorksheetPageSize; fileName?: string } = {}
): Promise<void> {
  const doc = await worksheetTestPagePdf(options);
  doc.save(options.fileName || "worksheet-print-test.pdf");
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
