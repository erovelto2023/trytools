import type { jsPDF } from "jspdf";
import { attributeCode, sectionAnswer } from "./engine";
import type { Candidate, DeductionBook, DeductionChapter, DeductionSection, TrimSizeId } from "./types";
import type { PrintPageMetrics } from "../print/layout";
import { drawPrintBorder, printDimensions, printPageMetrics } from "../print/layout";

type Doc = jsPDF;

const TRIM_SIZES: Record<TrimSizeId, { w: number; h: number; label: string }> = {
  letter: { w: 8.5, h: 11, label: "Letter (8.5 × 11 in)" },
  sixByNine: { w: 6, h: 9, label: "6 × 9 in" },
  a4: { w: 8.27, h: 11.69, label: "A4" },
  digest: { w: 5.5, h: 8.5, label: "Digest (5.5 × 8.5 in)" },
};

export function trimSize(id: TrimSizeId) {
  return TRIM_SIZES[id] ?? TRIM_SIZES.letter;
}

function clean(value: string): string {
  return String(value)
    .replace(/[–—]/g, "-")
    .replace(/·/g, "-")
    .replace(/’/g, "'")
    .replace(/“|”/g, '"')
    .replace(/°C/g, "C")
    .replace(/\u00a0/g, " ");
}

function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

type PdfOptions = {
  answersOnly?: boolean;
  chapterNumber?: number;
};

type Layout = {
  doc: Doc;
  pageW: number;
  pageH: number;
  trimW: number;
  trimH: number;
  bleed: number;
  pageNo: number;
  totalPages: number;
  settings: DeductionBook["settings"];
  title: string;
  y: number;
  margin: number;
} & PrintPageMetrics;

function applyMetrics(layout: Layout, pageNo: number) {
  Object.assign(
    layout,
    printPageMetrics({
      preset: layout.settings.printPreset,
      bleed: layout.bleed,
      trimW: layout.trimW,
      trimH: layout.trimH,
      pageNo,
      totalPages: layout.totalPages,
      digitalMargin: Math.min(layout.trimW, layout.trimH) * 0.085,
    })
  );
  layout.margin = layout.left;
}

function drawPageBorder(layout: Layout) {
  drawPrintBorder(layout.doc, layout, [29, 78, 216], layout.settings.pageBorder);
}

function createLayout(doc: Doc, book: DeductionBook, dims: ReturnType<typeof printDimensions>): Layout {
  const layout = {
    doc,
    ...dims,
    pageNo: 1,
    totalPages: book.chapters.reduce((total, chapter) => total + chapter.sections.length * 2 + 3, 6),
    settings: book.settings,
    title: book.title,
    y: 0,
    margin: 0,
    trimX: 0,
    trimY: 0,
    left: 0,
    rightEdge: dims.pageW,
    top: 0,
    contentBottom: dims.pageH,
    contentW: dims.pageW,
    folioY: dims.pageH,
    frameLeft: 0,
    frameTop: 0,
    frameWidth: dims.pageW,
    frameHeight: dims.pageH,
  } as Layout;
  applyMetrics(layout, 1);
  layout.y = layout.top;
  return layout;
}


function setFont(doc: Doc, size: number, style: "normal" | "bold" | "italic" = "normal", family: "times" | "helvetica" = "times") {
  doc.setFont(family, style);
  doc.setFontSize(size);
}

function drawFooter(layout: Layout) {
  if (layout.pageNo <= 1) return;
  const { doc, margin, rightEdge, folioY, pageNo, title } = layout;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(120, 128, 140);
  doc.text(clean(title), margin, folioY, { baseline: "middle" });
  doc.text(String(pageNo), rightEdge, folioY, { align: "right", baseline: "middle" });
}

function newPage(layout: Layout) {
  drawFooter(layout);
  layout.doc.addPage([layout.pageW, layout.pageH], layout.pageW > layout.pageH ? "landscape" : "portrait");
  layout.pageNo += 1;
  applyMetrics(layout, layout.pageNo);
  drawPageBorder(layout);
  layout.y = layout.top + 0.28;
}

function ensure(layout: Layout, height: number) {
  if (layout.y + height > layout.contentBottom) newPage(layout);
}

function paragraph(
  layout: Layout,
  text: string,
  options: { size?: number; style?: "normal" | "bold" | "italic"; color?: [number, number, number]; lineHeight?: number; gap?: number; family?: "times" | "helvetica" } = {}
) {
  const size = options.size ?? 10;
  const lineHeight = options.lineHeight ?? 1.35;
  const gap = options.gap ?? 0.1;
  layout.doc.setFont(options.family ?? "times", options.style ?? "normal");
  layout.doc.setFontSize(size);
  layout.doc.setTextColor(...(options.color ?? [35, 42, 54]));
  const lines = layout.doc.splitTextToSize(clean(text), layout.contentW) as string[];
  ensure(layout, lines.length * size * lineHeight * 0.0139 + gap);
  layout.doc.text(lines, layout.margin, layout.y, { baseline: "top" });
  layout.y += lines.length * size * lineHeight * 0.0139 + gap;
}

function rule(layout: Layout, gap = 0.12) {
  layout.doc.setDrawColor(196, 202, 212);
  layout.doc.setLineWidth(0.01);
  layout.doc.line(layout.margin, layout.y, layout.rightEdge, layout.y);
  layout.doc.setTextColor(35, 42, 54);
  layout.y += gap;
}

function drawCover(layout: Layout, book: DeductionBook) {
  const { doc, pageW, pageH, contentW, trimX, trimW, settings } = layout;
  if (settings.printFriendlyPages !== false) doc.setFillColor(255, 255, 255);
  else doc.setFillColor(241, 245, 249);
  doc.rect(0, 0, pageW, pageH, "F");
  if (settings.pageBorder !== "none") {
    doc.setDrawColor(29, 78, 216);
    doc.setLineWidth(0.035);
    doc.rect(layout.frameLeft, layout.frameTop, layout.frameWidth, layout.frameHeight, "S");
  }
  doc.setDrawColor(29, 78, 216);
  doc.setLineWidth(0.012);
  const centerX = trimX + trimW / 2;
  doc.line(centerX - contentW * 0.3, pageH * 0.29, centerX + contentW * 0.3, pageH * 0.29);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(Math.min(15, pageW * 2));
  doc.setTextColor(29, 78, 216);
  doc.text(
    book.settings.pageStyle === "illustrated"
      ? "ILLUSTRATED DETECTIVE CASE BOOK"
      : book.settings.pageStyle === "name-list"
        ? "NAME ELIMINATION MYSTERY BOOK"
        : "MASS DEDUCTION PUZZLE BOOK",
    centerX,
    pageH * 0.21,
    { align: "center" }
  );

  const titleSize = Math.max(22, Math.min(38, pageW * 4.7));
  doc.setFontSize(titleSize);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(clean(book.title), contentW) as string[];
  const titleTop = pageH * 0.35;
  titleLines.slice(0, 5).forEach((line, index) => {
    doc.text(line, centerX, titleTop + index * titleSize * 0.0125, { align: "center" });
  });

  doc.setFont("times", "italic");
  doc.setFontSize(Math.min(15, pageW * 1.85));
  doc.setTextColor(71, 85, 105);
  const subtitleLines = doc.splitTextToSize(clean(book.subtitle || "A book of verified investigations"), contentW) as string[];
  subtitleLines.slice(0, 3).forEach((line, index) => {
    doc.text(line, centerX, pageH * 0.65 + index * 0.2, { align: "center" });
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(clean(`${book.quality.totals.chapters} ${book.quality.totals.chapters === 1 ? "chapter" : "chapters"} - ${book.quality.totals.sections} investigations`), centerX, pageH * 0.78, {
    align: "center",
  });
  doc.text("Every puzzle independently verified", centerX, pageH * 0.81, { align: "center" });

  doc.setFont("times", "normal");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(clean(book.author || "TryTools Press"), centerX, layout.contentBottom, { align: "center" });
}

function drawFrontMatter(layout: Layout, book: DeductionBook, answersOnly = false) {
  if (!answersOnly) {
    drawCover(layout, book);
    newPage(layout);

    setFont(layout.doc, 9, "normal", "helvetica");
    layout.doc.setTextColor(100, 116, 139);
    layout.doc.text("Copyright", layout.margin, layout.y);
    layout.y += 0.25;
    paragraph(
      layout,
      `${book.title}\n${book.subtitle}\n\nGenerated ${new Date(book.createdAt).toLocaleDateString()} with the TryTools Mass Deduction Studio. This is a work of fiction. Names, entities and events in the candidate lists are generated for puzzle purposes and do not refer to real people or events.`,
      { size: 9, color: [71, 85, 105], lineHeight: 1.45 }
    );
    layout.y += 0.15;
    paragraph(layout, "Answer keys are printed at the back of the book. The final key is the only place in the interior where answers are revealed.", {
      size: 9,
      color: [71, 85, 105],
      lineHeight: 1.45,
    });
    newPage(layout);

    setFont(layout.doc, 22, "bold");
    layout.doc.setTextColor(15, 23, 42);
    layout.doc.text("How to solve", layout.margin, layout.y);
    layout.y += 0.42;
    paragraph(layout, book.description || "A collection of mass-deduction investigations.", { size: 10.5, lineHeight: 1.45, gap: 0.2 });
  if (book.settings.pageStyle === "illustrated") {
    paragraph(layout, "This edition uses illustrated case files: a cast of nine candidates, an illustrative scene reference, a blank attribute grid and an answer line. The full elimination key is printed at the back.", {
      size: 9.5,
      color: [71, 85, 105],
      lineHeight: 1.4,
      gap: 0.12,
    });
  }
    const illustrated = book.settings.pageStyle === "illustrated";
    const nameList = book.settings.pageStyle === "name-list";
    const steps = illustrated
      ? [
          "Each case file shows nine illustrated candidates with a portrait and a witness statement. One of them is the answer.",
          "Every statement is a verified clue: it is true of the answer and false for at least one other card.",
          "Cross off cards that fail a statement, then use the attribute grid to keep track of what you rule out. The scene reference is illustrative; no clue depends on a room position.",
          "Keep going until a single card remains, then write that name on the answer line.",
          "Turn to the answer key only after you have committed to an answer. The key shows the answer and the full elimination count.",
        ]
      : nameList
        ? [
            "Each case prints a full cross-off list of names. Every name is a possible answer.",
            "Read the clues in order. Each clue is true for the answer and false for at least one other name.",
            "Cross off every name that fails a clue. Keep going until a single name remains.",
            "Write the surviving name in the answer box, then check the final answer key at the back.",
            "The answer key records the elimination count, so you can verify the puzzle is unique.",
          ]
        : [
          "Each investigation begins with a complete candidate roster. Every row contains a name and a short code.",
          "Read the clues in order. Each clue is true for the answer and false for at least one other candidate.",
          "The roster key above each list translates the codes into hair colour, habitat, material, region or whichever attributes that puzzle uses.",
          "Cross out every candidate that fails a clue. Keep going until a single candidate remains.",
          "Turn to the answer key only after you have committed to an answer. The key shows the answer and the full elimination count.",
        ];
    steps.forEach((step, index) => {
      paragraph(layout, `${index + 1}. ${step}`, { size: 10, lineHeight: 1.4, gap: 0.1 });
    });
    layout.y += 0.2;
    setFont(layout.doc, 11, "bold");
    layout.doc.text("Difficulty guide", layout.margin, layout.y);
    layout.y += 0.25;
    paragraph(layout, "Easy puzzles use fewer clues. Medium adds more discriminating clues. Hard and Expert puzzles may use large rosters and more specific attributes.", {
      size: 9.5,
      color: [71, 85, 105],
      lineHeight: 1.4,
    });
    newPage(layout);
    setFont(layout.doc, 22, "bold");
    layout.doc.setTextColor(15, 23, 42);
    layout.doc.text("Book map", layout.margin, layout.y);
    layout.y += 0.4;
    book.chapters.forEach((chapter) => {
      paragraph(layout, `Chapter ${chapter.number}  ·  ${chapter.title}`, { size: 10.5, style: "bold", gap: 0.02 });
      paragraph(layout, chapter.sections.map((section) => section.categoryName).join(" · "), {
        size: 9,
        color: [100, 116, 139],
        gap: 0.12,
      });
    });
  } else {
    newPage(layout);
    setFont(layout.doc, 26, "bold");
    layout.doc.setTextColor(15, 23, 42);
    layout.doc.text("Answer key", layout.trimX + layout.trimW / 2, layout.y + 0.4, { align: "center" });
    layout.y += 0.9;
    paragraph(layout, `${book.title} · ${book.subtitle}`, { size: 10, color: [100, 116, 139], lineHeight: 1.3 });
    layout.y += 0.1;
  }
}

function rosterCode(section: DeductionSection, candidate: { attributes: Record<string, string> }): string {
  return section.attributes
    .map((attribute) => {
      const index = attribute.values.indexOf(candidate.attributes[attribute.key]);
      return index >= 0 ? attributeCode(index) : "?";
    })
    .join(" ");
}

function caseHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function caseChoice<T>(values: T[], seed: number): T {
  return values[seed % values.length];
}

function casePortraitColors(candidate: Candidate) {
  const hair = (candidate.attributes.hair ?? "").toLowerCase();
  const seed = caseHash(`${candidate.id}-${candidate.name}`);
  const skin = caseChoice(
    [
      [241, 201, 165],
      [222, 174, 124],
      [190, 132, 91],
      [142, 91, 61],
      [248, 218, 192],
    ] as [number, number, number][],
    seed
  );
  const hairColor: [number, number, number] = /gray|grey|silver|white/.test(hair)
    ? [174, 174, 168]
    : /blonde|gold|yellow/.test(hair)
      ? [196, 154, 76]
      : /red|ginger|auburn/.test(hair)
        ? [142, 74, 48]
        : /brown|chestnut/.test(hair)
          ? [91, 59, 42]
          : [42, 38, 35];
  const shirt = caseChoice(
    [
      [70, 91, 111],
      [131, 105, 82],
      [86, 112, 91],
      [128, 88, 91],
      [104, 95, 124],
      [136, 119, 78],
    ] as [number, number, number][],
    seed >>> 3
  );
  return { skin, hairColor, shirt, seed };
}

function drawCaseArt(doc: Doc, section: DeductionSection, candidate: Candidate, x: number, y: number, w: number, h: number) {
  if (section.entity === "person" || section.entity === "animal") {
    const { skin, hairColor, shirt, seed } = casePortraitColors(candidate);
    doc.setFillColor(221, 228, 235);
    doc.rect(x, y, w, h, "F");
    if (section.entity === "animal") {
      doc.setFillColor(...hairColor);
      doc.triangle(x + w * 0.2, y + h * 0.38, x + w * 0.34, y + h * 0.24, x + w * 0.45, y + h * 0.4, "F");
      doc.triangle(x + w * 0.8, y + h * 0.38, x + w * 0.66, y + h * 0.24, x + w * 0.55, y + h * 0.4, "F");
    }
    doc.setFillColor(...shirt);
    doc.ellipse(x + w / 2, y + h * 0.84, w * 0.36, h * 0.18, "F");
    doc.setFillColor(...skin);
    doc.rect(x + w * 0.42, y + h * 0.62, w * 0.16, h * 0.17, "F");
    doc.circle(x + w / 2, y + h * 0.42, w * 0.23, "F");
    doc.setFillColor(...hairColor);
    doc.ellipse(x + w / 2, y + h * 0.26, w * 0.24, h * 0.17, "F");
    if (seed % 3 === 0) {
      doc.setFillColor(35, 42, 54);
      doc.rect(x + w * 0.35, y + h * 0.39, w * 0.12, h * 0.035, "F");
      doc.rect(x + w * 0.53, y + h * 0.39, w * 0.12, h * 0.035, "F");
      doc.line(x + w * 0.47, y + h * 0.405, x + w * 0.53, y + h * 0.405);
    } else {
      doc.setFillColor(35, 42, 54);
      doc.circle(x + w * 0.42, y + h * 0.43, w * 0.018, "F");
      doc.circle(x + w * 0.58, y + h * 0.43, w * 0.018, "F");
    }
    doc.setDrawColor(65, 52, 48);
    doc.setLineWidth(0.008);
    doc.line(x + w * 0.45, y + h * 0.54, x + w * 0.55, y + h * 0.54);
    return;
  }

  doc.setFillColor(226, 232, 235);
  doc.rect(x, y, w, h, "F");
  if (section.entity === "location") {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x + w * 0.18, y + h * 0.2, w * 0.64, h * 0.48, 0.04, 0.04, "F");
    doc.setDrawColor(75, 95, 110);
    doc.setLineWidth(0.012);
    doc.rect(x + w * 0.18, y + h * 0.2, w * 0.64, h * 0.48);
    doc.line(x + w * 0.36, y + h * 0.2, x + w * 0.36, y + h * 0.68);
    doc.line(x + w * 0.18, y + h * 0.42, x + w * 0.82, y + h * 0.42);
    doc.setFillColor(182, 76, 67);
    doc.circle(x + w * 0.58, y + h * 0.28, w * 0.07, "F");
    doc.triangle(x + w * 0.58, y + h * 0.37, x + w * 0.52, y + h * 0.27, x + w * 0.64, y + h * 0.27, "F");
  } else {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.58, 0.05, 0.05, "F");
    doc.setDrawColor(75, 95, 110);
    doc.setLineWidth(0.012);
    doc.roundedRect(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.58, 0.05, 0.05, "S");
    doc.setFillColor(182, 76, 67);
    doc.circle(x + w * 0.5, y + h * 0.42, w * 0.12, "F");
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.018);
    doc.line(x + w * 0.44, y + h * 0.42, x + w * 0.56, y + h * 0.42);
    doc.line(x + w * 0.5, y + h * 0.36, x + w * 0.5, y + h * 0.48);
  }
}

function illustratedCast(section: DeductionSection): Candidate[] {
  const answer = section.candidates.find((candidate) => candidate.id === section.answerId) ?? section.candidates[0];
  const others = section.candidates.filter((candidate) => candidate.id !== answer?.id).slice(0, 8);
  if (!answer) return others;
  const cast = [...others];
  cast.splice(section.seed % (cast.length + 1), 0, answer);
  return cast;
}

function drawCaseCard(
  layout: Layout,
  section: DeductionSection,
  candidate: Candidate,
  statements: string[],
  x: number,
  y: number,
  w: number,
  h: number,
  index: number,
  victim: boolean
) {
  const { doc } = layout;
  if (layout.settings.printFriendlyPages !== false) doc.setFillColor(255, 255, 255);
  else doc.setFillColor(248, 246, 241);
  doc.setDrawColor(49, 54, 62);
  doc.setLineWidth(0.012);
  doc.roundedRect(x, y, w, h, 0.06, 0.06, "FD");

  const cardLabel = section.entity === "person" ? "SUSPECT" : section.entity === "location" ? "LOCATION" : "CANDIDATE";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.8);
  doc.setTextColor(victim ? 180 : 120, victim ? 54 : 127, victim ? 50 : 136);
  doc.text(clean(victim ? "THE VICTIM" : `${cardLabel} ${String(index + 1).padStart(2, "0")}`), x + w / 2, y + 0.16, { align: "center" });

  const artSize = Math.min(w * 0.6, h * 0.42);
  const artX = x + (w - artSize) / 2;
  const artY = y + 0.25;
  drawCaseArt(doc, section, candidate, artX, artY, artSize, artSize);
  doc.setDrawColor(49, 54, 62);
  doc.setLineWidth(0.012);
  doc.rect(artX, artY, artSize, artSize);

  if (victim) {
    doc.setDrawColor(180, 54, 50);
    doc.setLineWidth(0.025);
    doc.line(artX + 0.06, artY + 0.06, artX + artSize - 0.06, artY + artSize - 0.06);
    doc.line(artX + artSize - 0.06, artY + 0.06, artX + 0.06, artY + artSize - 0.06);
  }

  const nameY = artY + artSize + 0.2;
  doc.setFont("times", "italic");
  let nameSize = 10.5;
  doc.setFontSize(nameSize);
  while (nameSize > 7.2 && doc.getTextWidth(clean(candidate.name)) > w - 0.24) {
    nameSize -= 0.25;
    doc.setFontSize(nameSize);
  }
  doc.setTextColor(31, 37, 46);
  doc.text(clean(candidate.name), x + w / 2, nameY, { align: "center" });

  const bubbleY = nameY + 0.11;
  const bubbleH = Math.max(0.38, y + h - bubbleY - 0.1);
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(201, 194, 183);
  doc.setLineWidth(0.009);
  doc.roundedRect(x + 0.1, bubbleY, w - 0.2, bubbleH, 0.08, 0.08, "FD");

  doc.setFont("helvetica", "normal");
  let statementSize = 7.6;
  doc.setFontSize(statementSize);
  const statementText = clean(statements.join("  "));
  let lines = doc.splitTextToSize(statementText, w - 0.3) as string[];
  const maxLines = Math.max(2, Math.floor((bubbleH - 0.14) / (statementSize * 0.0155)));
  while (statementSize > 5.8 && lines.length > maxLines) {
    statementSize -= 0.2;
    doc.setFontSize(statementSize);
    lines = doc.splitTextToSize(statementText, w - 0.3) as string[];
  }
  doc.setTextColor(55, 62, 72);
  const lineGap = statementSize * 0.0155;
  const firstLine = bubbleY + 0.1 + Math.max(0, (bubbleH - 0.16 - Math.min(lines.length, maxLines) * lineGap) / 2);
  lines.slice(0, maxLines).forEach((line, lineIndex) => {
    doc.text(line, x + w / 2, firstLine + lineIndex * lineGap, { align: "center" });
  });
}

function drawIllustratedCase(layout: Layout, section: DeductionSection, sectionNumber: number) {
  newPage(layout);
  const { doc, contentW, margin } = layout;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(29, 78, 216);
  doc.text(`CASE FILE ${String(sectionNumber).padStart(2, "0")}`, margin, layout.y);
  layout.y += 0.24;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(clean(section.categoryName), contentW) as string[];
  titleLines.slice(0, 2).forEach((line, index) => doc.text(line, margin, layout.y + index * 0.3));
  layout.y += titleLines.slice(0, 2).length * 0.3 + 0.06;
  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const promptLines = doc.splitTextToSize(clean(section.prompt), contentW) as string[];
  promptLines.slice(0, 3).forEach((line, index) => doc.text(line, margin, layout.y + index * 0.16));
  layout.y += Math.min(3, promptLines.length) * 0.16 + 0.15;

  const cast = illustratedCast(section);
  const gap = 0.14;
  const columns = 3;
  const rows = 3;
  const cardW = (contentW - gap * (columns - 1)) / columns;
  const top = layout.y;
  const bottom = layout.contentBottom - 0.12;
  const cardH = (bottom - top - gap * (rows - 1)) / rows;
  const victim = section.categoryId === "find-killer" || section.categoryId === "murder" ? cast.find((candidate) => candidate.id !== section.answerId) : undefined;

  cast.forEach((candidate, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = margin + column * (cardW + gap);
    const y = top + row * (cardH + gap);
    const statements = section.clues.filter((_, clueIndex) => clueIndex % Math.max(1, cast.length) === index).map((clue) => clue.text);
    drawCaseCard(layout, section, candidate, statements, x, y, cardW, cardH, index, candidate.id === victim?.id);
  });

  drawSceneBoard(layout, section, cast, sectionNumber);
}

function drawSceneMap(doc: Doc, x: number, y: number, w: number, h: number) {
  const roomNames = ["STUDY", "HALL", "KITCHEN", "PARLOUR", "LIBRARY", "GARDEN"];
  const roomWidths = [0.31, 0.35, 0.34];
  const roomHeights = [0.44, 0.56];
  doc.setFillColor(238, 240, 232);
  doc.setDrawColor(53, 60, 66);
  doc.setLineWidth(0.025);
  doc.rect(x, y, w, h, "FD");
  let roomIndex = 0;
  let cursorY = y;
  roomHeights.forEach((rowHeight, row) => {
    let cursorX = x;
    roomWidths.forEach((width, column) => {
      const roomW = w * width;
      const roomH = h * rowHeight;
      const index = roomIndex;
      const fill: [number, number, number] = (row + column) % 2 === 0 ? [224, 229, 219] : [235, 226, 215];
      doc.setFillColor(...fill);
      doc.setDrawColor(67, 72, 74);
      doc.setLineWidth(0.018);
      doc.rect(cursorX + 0.08, cursorY + 0.08, roomW - 0.16, roomH - 0.16, "FD");
      if (index === 0) {
        doc.setFillColor(126, 91, 69);
        doc.rect(cursorX + 0.35, cursorY + 0.28, roomW * 0.32, roomH * 0.14, "F");
        doc.rect(cursorX + 0.35, cursorY + 0.46, roomW * 0.32, roomH * 0.08, "F");
      } else if (index === 1) {
        doc.setFillColor(175, 159, 139);
        doc.circle(cursorX + roomW * 0.55, cursorY + roomH * 0.45, roomW * 0.13, "F");
      } else if (index === 2) {
        doc.setFillColor(191, 194, 184);
        doc.rect(cursorX + roomW * 0.2, cursorY + roomH * 0.2, roomW * 0.22, roomH * 0.1, "F");
        doc.rect(cursorX + roomW * 0.6, cursorY + roomH * 0.2, roomW * 0.18, roomH * 0.1, "F");
        doc.rect(cursorX + roomW * 0.38, cursorY + roomH * 0.62, roomW * 0.28, roomH * 0.08, "F");
      } else if (index === 3) {
        doc.setFillColor(118, 99, 82);
        doc.rect(cursorX + roomW * 0.24, cursorY + roomH * 0.56, roomW * 0.52, roomH * 0.1, "F");
        doc.rect(cursorX + roomW * 0.3, cursorY + roomH * 0.2, roomW * 0.12, roomH * 0.12, "F");
      } else if (index === 4) {
        doc.setFillColor(139, 116, 93);
        doc.rect(cursorX + roomW * 0.15, cursorY + roomH * 0.18, roomW * 0.18, roomH * 0.52, "F");
        doc.rect(cursorX + roomW * 0.58, cursorY + roomH * 0.18, roomW * 0.18, roomH * 0.52, "F");
        doc.setFillColor(92, 112, 88);
        doc.circle(cursorX + roomW * 0.45, cursorY + roomH * 0.55, roomW * 0.09, "F");
      } else {
        doc.setFillColor(122, 150, 112);
        doc.circle(cursorX + roomW * 0.26, cursorY + roomH * 0.35, roomW * 0.09, "F");
        doc.circle(cursorX + roomW * 0.7, cursorY + roomH * 0.6, roomW * 0.08, "F");
      }
      const label = roomNames[index] ?? "ROOM";
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.2);
      const labelW = doc.getTextWidth(label) + 0.12;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(53, 60, 66);
      doc.setLineWidth(0.01);
      doc.roundedRect(cursorX + roomW / 2 - labelW / 2, cursorY + roomH - 0.22, labelW, 0.15, 0.04, 0.04, "FD");
      doc.setTextColor(31, 37, 46);
      doc.text(label, cursorX + roomW / 2, cursorY + roomH - 0.12, { align: "center" });
      cursorX += roomW;
      roomIndex += 1;
    });
    cursorY += h * rowHeight;
  });
}

function drawDeductionGrid(layout: Layout, section: DeductionSection, cast: Candidate[], x: number, y: number, w: number, h: number) {
  const { doc } = layout;
  const columns = section.attributes.slice(0, 6).map((attribute) => {
    const label = attribute.key === "occupation" ? "JOB" : attribute.key === "birthSeason" ? "BORN" : attribute.label.replace(/ band$/i, "");
    return label.slice(0, 6).toUpperCase();
  });
  const labelW = Math.min(1.45, w * 0.28);
  const gridX = x + labelW;
  const gridW = w - labelW;
  const rows = 9;
  const cols = columns.length;
  const rowH = h / rows;
  const colW = gridW / cols;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.4);
  doc.setTextColor(83, 92, 103);
  columns.forEach((column, index) => {
    doc.text(column, gridX + colW * index + colW / 2, y - 0.08, { align: "center" });
  });
  for (let row = 0; row < rows; row += 1) {
    if (row % 2 === 0 && layout.settings.printFriendlyPages === false) {
      doc.setFillColor(246, 248, 250);
      doc.rect(gridX, y + rowH * row, gridW, rowH, "F");
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.8);
    doc.setTextColor(55, 62, 72);
    const name = cast[row]?.name ?? "";
    let size = 5.8;
    doc.setFontSize(size);
    while (size > 4.4 && doc.getTextWidth(clean(name)) > labelW - 0.1) {
      size -= 0.2;
      doc.setFontSize(size);
    }
    doc.text(clean(name), x, y + rowH * row + rowH / 2 + 0.02);
  }
  doc.setDrawColor(143, 156, 169);
  doc.setLineWidth(0.007);
  for (let row = 0; row <= rows; row += 1) doc.line(gridX, y + rowH * row, gridX + gridW, y + rowH * row);
  for (let col = 0; col <= cols; col += 1) doc.line(gridX + colW * col, y, gridX + colW * col, y + h);
  doc.setDrawColor(53, 60, 66);
  doc.setLineWidth(0.015);
  doc.rect(gridX, y, gridW, h);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.2);
  doc.setTextColor(110, 118, 130);
  doc.text("Mark the attribute values each card can still have. Use X for impossible and ? for unknown.", x, y + h + 0.13);
  doc.setFont("helvetica", "normal");
}

function drawSceneBoard(layout: Layout, section: DeductionSection, cast: Candidate[], sectionNumber: number) {
  newPage(layout);
  const { doc, contentW, margin } = layout;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(29, 78, 216);
  doc.text(`CASE FILE ${String(sectionNumber).padStart(2, "0")} / SCENE BOARD`, margin, layout.y);
  layout.y += 0.3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text("Scene reference and deduction grid", margin, layout.y);
  layout.y += 0.36;
  doc.setFont("times", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const sceneNote = doc.splitTextToSize(
    "Illustrative only - this is not a spatial puzzle. Solve from the statements; track entries in the attribute grid.",
    contentW
  ) as string[];
  doc.text(sceneNote, margin, layout.y);
  layout.y += sceneNote.length * 0.16 + 0.18;

  const mapH = Math.min(3.4, (layout.contentBottom - layout.y) * 0.34);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(83, 92, 103);
  doc.text("ILLUSTRATIVE SCENE REFERENCE - ROOM POSITIONS ARE NOT CLUES", margin, layout.y);
  layout.y += 0.12;
  drawSceneMap(doc, margin, layout.y, contentW, mapH);
  layout.y += mapH + 0.2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text("DEDUCTION GRID", margin, layout.y);
  layout.y += 0.2;
  const gridTop = layout.y + 0.1;
  const answerY = layout.contentBottom - 0.45;
  const gridH = Math.max(2.2, answerY - gridTop - 0.45);
  drawDeductionGrid(layout, section, cast, margin, gridTop, contentW, gridH);

  doc.setFont("times", "normal");
  doc.setFontSize(12);
  doc.setTextColor(31, 37, 46);
  const answerLabel = `${section.subject} is`;
  doc.text(clean(answerLabel), margin, answerY);
  const lineStart = margin + Math.max(1.5, doc.getTextWidth(clean(answerLabel)) + 0.15);
  doc.setDrawColor(53, 60, 66);
  doc.setLineWidth(0.012);
  doc.line(lineStart, answerY + 0.02, margin + contentW, answerY + 0.02);
}

function drawNameListSection(layout: Layout, section: DeductionSection, sectionNumber: number) {
  newPage(layout);
  const { doc, contentW, margin } = layout;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(150, 94, 48);
  doc.text(`CASE ${String(sectionNumber).padStart(2, "0")} / NAME ELIMINATION`, margin, layout.y);
  layout.y += 0.26;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(23);
  doc.setTextColor(15, 23, 42);
  doc.text(clean(section.categoryName), margin, layout.y);
  layout.y += 0.34;
  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const prompt = doc.splitTextToSize(clean(section.prompt), contentW) as string[];
  doc.text(prompt.slice(0, 3), margin, layout.y);
  layout.y += Math.min(3, prompt.length) * 0.16 + 0.15;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text("CLUES", margin, layout.y);
  layout.y += 0.2;
  section.clues.forEach((clue) => {
    ensure(layout, 0.2);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(55, 62, 72);
    doc.text(`${clue.number}.`, margin, layout.y);
    const lines = doc.splitTextToSize(clean(clue.text), contentW - 0.24) as string[];
    doc.text(lines, margin + 0.22, layout.y);
    layout.y += Math.max(0.16, lines.length * 0.15 + 0.02);
  });
  layout.y += 0.25;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text("CROSS-OFF LIST", margin, layout.y);
  layout.y += 0.2;
  doc.setFont("times", "italic");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("Cross off every name a clue rules out. The last name standing is the answer.", margin, layout.y);
  layout.y += 0.22;

  const columns = 4;
  const gap = 0.13;
  const columnW = (contentW - gap * (columns - 1)) / columns;
  const rowH = 0.135;
  let index = 0;
  let continued = false;
  while (index < section.candidates.length) {
    if (continued) {
      newPage(layout);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(clean(`${section.categoryName} - name roster continued`), margin, layout.y);
      layout.y += 0.22;
    }
    const rows = Math.floor((layout.contentBottom - layout.y) / rowH);
    if (rows < 5) {
      continued = true;
      continue;
    }
    for (let row = 0; row < rows && index < section.candidates.length; row += 1) {
      for (let column = 0; column < columns && index < section.candidates.length; column += 1) {
        const candidate = section.candidates[index];
        const x = margin + column * (columnW + gap);
        let size = 6.2;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(size);
        while (size > 4.8 && doc.getTextWidth(clean(candidate.name)) > columnW - 0.04) {
          size -= 0.15;
          doc.setFontSize(size);
        }
        doc.setTextColor(35, 42, 54);
        doc.text(clean(candidate.name), x, layout.y + row * rowH);
        index += 1;
      }
    }
    continued = true;
  }
}

function drawRosterHeader(layout: Layout, section: DeductionSection, continued: boolean) {
  if (continued) {
    newPage(layout);
    setFont(layout.doc, 10, "bold");
    layout.doc.setTextColor(15, 23, 42);
    layout.doc.text(clean(`${section.categoryName} · roster continued`), layout.margin, layout.y);
    layout.y += 0.24;
  } else {
    setFont(layout.doc, 11, "bold", "helvetica");
    layout.doc.setTextColor(15, 23, 42);
    layout.doc.text("CANDIDATE ROSTER", layout.margin, layout.y);
    layout.y += 0.22;
  }

  if (section.rosterMode === "attributes") {
    setFont(layout.doc, 7.2, "bold", "helvetica");
    layout.doc.setTextColor(100, 116, 139);
    layout.doc.text(`Code order: ${section.attributes.map((attribute) => attribute.label).join(" / ")}`, layout.margin, layout.y);
    layout.y += 0.15;
    if (!continued) {
      section.attributes.forEach((attribute) => {
        const values = attribute.values
          .map((value, index) => `${attributeCode(index)} ${value}`)
          .join("   ");
        paragraph(layout, `${attribute.label}: ${values}`, {
          size: 7,
          family: "helvetica",
          color: [71, 85, 105],
          lineHeight: 1.2,
          gap: 0.015,
        });
      });
      layout.y += 0.1;
    }
  } else {
    setFont(layout.doc, 7.5, "normal", "helvetica");
    layout.doc.setTextColor(100, 116, 139);
    layout.doc.text("The answer is one of the entries below. Every clue refers to its letters or digits.", layout.margin, layout.y);
    layout.y += 0.18;
  }
}

function drawSection(layout: Layout, section: DeductionSection, sectionNumber: number) {
  newPage(layout);
  setFont(layout.doc, 8, "bold", "helvetica");
  layout.doc.setTextColor(29, 78, 216);
  layout.doc.text(`SECTION ${sectionNumber}`, layout.margin, layout.y);
  layout.y += 0.25;
  setFont(layout.doc, 23, "bold");
  layout.doc.setTextColor(15, 23, 42);
  const title = layout.doc.splitTextToSize(clean(section.categoryName), layout.contentW) as string[];
  title.forEach((line, index) => layout.doc.text(line, layout.margin, layout.y + index * 0.32));
  layout.y += title.length * 0.32 + 0.12;
  paragraph(layout, section.prompt, { size: 10, color: [71, 85, 105], lineHeight: 1.35, gap: 0.16 });
  setFont(layout.doc, 10, "bold", "helvetica");
  layout.doc.setTextColor(15, 23, 42);
  layout.doc.text("CLUES", layout.margin, layout.y);
  layout.y += 0.22;
  section.clues.forEach((clue) => {
    ensure(layout, 0.2);
    setFont(layout.doc, 9, "normal", "helvetica");
    layout.doc.setTextColor(35, 42, 54);
    layout.doc.text(`${clue.number}.`, layout.margin, layout.y);
    layout.doc.text(clean(clue.text), layout.margin + 0.22, layout.y, { maxWidth: layout.contentW - 0.22 });
    layout.y += 0.185;
  });
  layout.y += 0.2;
  drawRosterHeader(layout, section, false);

  const cols = section.rosterMode === "names" ? 4 : section.clues.length > 13 ? 2 : 3;
  const gap = 0.14;
  const colW = (layout.contentW - gap * (cols - 1)) / cols;
  const rowH = 0.145;
  let index = 0;
  let firstPage = true;

  while (index < section.candidates.length) {
    if (!firstPage) drawRosterHeader(layout, section, true);
    const rows = Math.floor((layout.contentBottom - layout.y) / rowH);
    if (rows < 4) {
      drawRosterHeader(layout, section, true);
      continue;
    }
    for (let row = 0; row < rows && index < section.candidates.length; row += 1) {
      for (let col = 0; col < cols && index < section.candidates.length; col += 1) {
        const candidate = section.candidates[index];
        const entry =
          section.rosterMode === "attributes"
            ? `${candidate.name} - ${rosterCode(section, candidate)}`
            : candidate.name;
        const x = layout.margin + col * (colW + gap);
        let size = section.rosterMode === "names" ? 7.5 : 6.6;
        layout.doc.setFont("helvetica", "normal");
        layout.doc.setFontSize(size);
        while (size > 4.6 && layout.doc.getTextWidth(clean(entry)) > colW) {
          size -= 0.2;
          layout.doc.setFontSize(size);
        }
        layout.doc.setTextColor(35, 42, 54);
        layout.doc.text(clean(entry), x, layout.y + row * rowH);
        index += 1;
      }
    }
    if (index < section.candidates.length) {
      firstPage = false;
    }
  }
}

function drawChapter(layout: Layout, chapter: DeductionChapter, pageStyle: string | undefined) {
  newPage(layout);
  setFont(layout.doc, 8, "bold", "helvetica");
  layout.doc.setTextColor(29, 78, 216);
  layout.doc.text(`CHAPTER ${chapter.number}`, layout.margin, layout.y);
  layout.y += 0.3;
  setFont(layout.doc, 27, "bold");
  layout.doc.setTextColor(15, 23, 42);
  const title = layout.doc.splitTextToSize(clean(chapter.title), layout.contentW) as string[];
  title.forEach((line, index) => layout.doc.text(line, layout.margin, layout.y + index * 0.38));
  layout.y += title.length * 0.38 + 0.18;
  chapter.story.forEach((text) => paragraph(layout, text, { size: 10.5, lineHeight: 1.45, gap: 0.13 }));
  layout.y += 0.1;
  setFont(layout.doc, 9, "italic");
  layout.doc.setTextColor(100, 116, 139);
  layout.doc.text(
    clean(`This chapter contains ${chapter.sections.length} investigations - ${chapter.sections[0]?.clues.length ?? 0} clues each`),
    layout.margin,
    layout.y
  );
  layout.y += 0.2;
  chapter.sections.forEach((section, index) => {
    if (pageStyle === "name-list") {
      drawNameListSection(layout, section, index + 1);
    } else if (pageStyle === "illustrated" && section.rosterMode === "attributes") {
      drawIllustratedCase(layout, section, index + 1);
    } else {
      drawSection(layout, section, index + 1);
    }
  });
}

function drawAnswerKey(layout: Layout, book: DeductionBook, onlyChapter?: number, newPageFirst = true) {
  if (newPageFirst) newPage(layout);
  setFont(layout.doc, 8, "bold", "helvetica");
  layout.doc.setTextColor(29, 78, 216);
  layout.doc.text("SOLUTIONS", layout.margin, layout.y);
  layout.y += 0.3;
  setFont(layout.doc, 26, "bold");
  layout.doc.setTextColor(15, 23, 42);
  layout.doc.text(onlyChapter ? "Chapter answer key" : "Final answer key", layout.margin, layout.y);
  layout.y += 0.42;
  paragraph(layout, "Each entry lists the surviving answer and the candidate count after every clue. A final count of 1 is the proof that the puzzle is unique.", {
    size: 9.5,
    color: [71, 85, 105],
    lineHeight: 1.35,
    gap: 0.18,
  });

  book.chapters
    .filter((chapter) => !onlyChapter || chapter.number === onlyChapter)
    .forEach((chapter) => {
      ensure(layout, 0.9);
      layout.y += 0.1;
      setFont(layout.doc, 13, "bold");
      layout.doc.setTextColor(15, 23, 42);
      layout.doc.text(clean(`Chapter ${chapter.number} · ${chapter.title}`), layout.margin, layout.y);
      layout.y += 0.28;
      chapter.sections.forEach((section) => {
        ensure(layout, 0.72);
        const answer = sectionAnswer(section);
        setFont(layout.doc, 9, "bold", "helvetica");
        layout.doc.setTextColor(29, 78, 216);
        layout.doc.text(clean(section.categoryName), layout.margin, layout.y);
        layout.y += 0.15;
        layout.doc.setTextColor(15, 23, 42);
        layout.doc.text(clean(`Answer: ${answer?.name ?? "No answer"}`), layout.margin + 0.2, layout.y);
        layout.y += 0.16;
        setFont(layout.doc, 7.4, "normal", "helvetica");
        layout.doc.setTextColor(100, 116, 139);
        const trail = section.history.map((step) => formatNumber(step.remaining)).join("  >  ");
        layout.doc.text(clean(`Elimination: ${trail}`), layout.margin, layout.y);
        layout.y += 0.19;
      });
      layout.y += 0.06;
    });
}

export async function deductionBookPdf(book: DeductionBook, options: PdfOptions = {}): Promise<Doc> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const trim = trimSize(book.trim);
  const dims = printDimensions(book.settings.printPreset, book.settings.kdpBleed, trim.w, trim.h);
  const doc = new JsPdf({
    unit: "in",
    format: [dims.pageW, dims.pageH],
    orientation: dims.pageW > dims.pageH ? "landscape" : "portrait",
    compress: true,
  });
  doc.setProperties({
    title: options.answersOnly ? `${book.title} - Answer Key` : book.title,
    subject: "Mass deduction puzzle book",
    author: book.author || "TryTools",
    creator: "TryTools Mass Deduction Studio",
  });

  const layout = createLayout(doc, book, dims);
  if (options.answersOnly) {
    drawAnswerKey(layout, book, options.chapterNumber, false);
  } else {
    drawFrontMatter(layout, book, false);
    book.chapters
      .filter((chapter) => !options.chapterNumber || chapter.number === options.chapterNumber)
      .forEach((chapter) => drawChapter(layout, chapter, book.settings.pageStyle));
    drawAnswerKey(layout, book);
  }
  drawFooter(layout);
  return doc;
}

export async function deductionBookPdfBytes(book: DeductionBook, options: PdfOptions = {}): Promise<ArrayBuffer> {
  const doc = await deductionBookPdf(book, options);
  return doc.output("arraybuffer") as ArrayBuffer;
}

export async function downloadDeductionBookPdf(book: DeductionBook, options: PdfOptions & { fileName?: string } = {}): Promise<void> {
  const doc = await deductionBookPdf(book, options);
  const base =
    options.fileName ??
    (options.answersOnly
      ? `${slug(book.title)}-answer-key.pdf`
      : options.chapterNumber
        ? `${slug(book.title)}-chapter-${options.chapterNumber}.pdf`
        : `${slug(book.title)}.pdf`);
  doc.save(base.endsWith(".pdf") ? base : `${base}.pdf`);
}

export function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "deduction-book"
  );
}

export function bookMarkdown(book: DeductionBook): string {
  const lines: string[] = [`# ${book.title}`, "", book.subtitle, "", `By ${book.author}`, "", book.description, ""];
  lines.push("## How to solve", "");
  lines.push("Read each clue, cross out candidates that fail it, and stop when one candidate remains. The answer key is at the end.", "");
  book.chapters.forEach((chapter) => {
    lines.push(`## Chapter ${chapter.number}: ${chapter.title}`, "");
    chapter.story.forEach((paragraph) => lines.push(paragraph, ""));
    chapter.sections.forEach((section, index) => {
      lines.push(`### Section ${index + 1}: ${section.categoryName}`, "");
      lines.push(section.prompt, "");
      section.clues.forEach((clue) => lines.push(`${clue.number}. ${clue.text}`));
      lines.push("", "#### Candidate roster", "");
      if (section.rosterMode === "attributes") {
        section.attributes.forEach((attribute) => {
          lines.push(`${attribute.label}: ${attribute.values.map((value, valueIndex) => `${attributeCode(valueIndex)} ${value}`).join(", ")}`);
        });
        lines.push("");
        section.candidates.forEach((candidate) => lines.push(`${candidate.name} — ${rosterCode(section, candidate)}`));
      } else {
        section.candidates.forEach((candidate) => lines.push(candidate.name));
      }
      lines.push("");
    });
  });
  lines.push("## Final answer key", "");
  book.chapters.forEach((chapter) => {
    lines.push(`### Chapter ${chapter.number}: ${chapter.title}`, "");
    chapter.sections.forEach((section) => {
      const answer = sectionAnswer(section);
      lines.push(`- ${section.categoryName}: **${answer?.name ?? "No answer"}** — ${section.history.map((step) => step.remaining).join(" > ")}`);
    });
  });
  return lines.join("\n");
}

export function candidateCsv(book: DeductionBook, selected?: { chapterId: string; sectionId: string }): string {
  const targetSection = selected
    ? book.chapters.find((chapter) => chapter.id === selected.chapterId)?.sections.find((section) => section.id === selected.sectionId)
    : book.chapters[0]?.sections[0];
  const attributeKeys = targetSection?.attributes.map((attribute) => attribute.key) ?? [];
  const rows: string[][] = [
    ["chapter", "section", "candidate", "is_answer", ...(targetSection?.attributes.map((attribute) => attribute.label) ?? [])],
  ];
  book.chapters.forEach((chapter) => {
    chapter.sections.forEach((section) => {
      if (selected && (chapter.id !== selected.chapterId || section.id !== selected.sectionId)) return;
      section.candidates.forEach((candidate) => {
        rows.push([
          String(chapter.number),
          section.categoryName,
          candidate.name,
          candidate.id === section.answerId ? "yes" : "no",
          ...attributeKeys.map((key) => candidate.attributes[key] ?? ""),
        ]);
      });
    });
  });
  return rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
}
