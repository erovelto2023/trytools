import type { jsPDF } from "jspdf";
import type { LogicGridBook, LogicGridCase, LogicGridSettings, LogicWeapon } from "./engine";
import type { PrintPageMetrics } from "../print/layout";
import { drawPrintBorder, printDimensions, printPageMetrics } from "../print/layout";

type Doc = jsPDF;

const TRIM = { w: 8.5, h: 11 };

type Layout = {
  doc: Doc;
  pageW: number;
  pageH: number;
  trimW: number;
  trimH: number;
  bleed: number;
  pageNo: number;
  totalPages: number;
  y: number;
  settings: LogicGridSettings;
  title: string;
} & PrintPageMetrics;

function clean(value: string): string {
  return String(value)
    .replace(/[–—]/g, "-")
    .replace(/·/g, "-")
    .replace(/’/g, "'")
    .replace(/“|”/g, '"')
    .replace(/\u00a0/g, " ");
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

function wrap(doc: Doc, text: string, width: number): string[] {
  return doc.splitTextToSize(clean(text), width) as string[];
}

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
      digitalMargin: 0.7,
    })
  );
}

function createLayout(doc: Doc, title: string, settings: LogicGridSettings, book: LogicGridBook): Layout {
  const dims = printDimensions(settings.printPreset, settings.kdpBleed, TRIM.w, TRIM.h);
  const layout = {
    doc,
    ...dims,
    pageNo: 1,
    totalPages: book.cases.length + 4,
    settings,
    title,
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

function drawFooter(layout: Layout) {
  if (layout.pageNo <= 1) return;
  const { doc, left, rightEdge, folioY, pageNo, title } = layout;
  setFont(doc, 7.5, "normal", "helvetica");
  doc.setTextColor(120, 128, 140);
  doc.text(clean(title), left, folioY);
  doc.text(String(pageNo), rightEdge, folioY, { align: "right" });
}

function drawPageBorder(layout: Layout) {
  drawPrintBorder(layout.doc, layout, [150, 94, 48], layout.settings.pageBorder);
}

function newPage(layout: Layout) {
  drawFooter(layout);
  layout.doc.addPage([layout.pageW, layout.pageH], "portrait");
  layout.pageNo += 1;
  applyMetrics(layout, layout.pageNo);
  drawPageBorder(layout);
  layout.y = layout.top + 0.28;
}

function drawCover(layout: Layout, book: LogicGridBook) {
  const { doc, pageW, pageH, trimX, trimW, contentW } = layout;
  const white = layout.settings.printFriendlyPages !== false;
  doc.setFillColor(white ? 255 : 243, white ? 255 : 240, white ? 255 : 232);
  doc.rect(0, 0, pageW, pageH, "F");
  drawPageBorder(layout);
  const centerX = trimX + trimW / 2;

  setFont(doc, 10, "bold", "helvetica");
  doc.setTextColor(150, 94, 48);
  doc.text("A LOGIC GRID MYSTERY BOOK", centerX, 1.9, { align: "center" });
  setFont(doc, 30, "bold", "helvetica");
  doc.setTextColor(31, 37, 46);
  const title = wrap(doc, book.title, contentW);
  title.slice(0, 4).forEach((line, index) => doc.text(line, centerX, 3.3 + index * 0.45, { align: "center" }));
  setFont(doc, 14, "italic");
  doc.setTextColor(78, 86, 96);
  const subtitle = wrap(doc, book.subtitle, contentW);
  subtitle.slice(0, 3).forEach((line, index) => doc.text(line, centerX, 5.25 + index * 0.24, { align: "center" }));
  setFont(doc, 9, "normal", "helvetica");
  doc.setTextColor(78, 86, 96);
  doc.text(`${book.cases.length} cases - one unique solution each`, centerX, 6.4, { align: "center" });
  doc.text("WHO / WHAT / WHERE", centerX, 6.65, { align: "center" });
  setFont(doc, 12);
  doc.setTextColor(31, 37, 46);
  doc.text(clean(book.author), centerX, layout.contentBottom, { align: "center" });
}

function drawHowTo(layout: Layout, book: LogicGridBook) {
  newPage(layout);
  const { doc } = layout;
  setFont(doc, 25, "bold", "helvetica");
  doc.setTextColor(31, 37, 46);
  doc.text("How to solve", layout.left, layout.y);
  layout.y += 0.4;
  setFont(doc, 10.5, "normal");
  doc.setTextColor(62, 70, 80);
  const intro = wrap(
    doc,
    "Each case gives you five suspects, five weapons and five rooms. Every suspect has exactly one weapon and one room. The murderer is the suspect whose weapon and room match the evidence.",
    layout.contentW
  );
  doc.text(intro, layout.left, layout.y);
  layout.y += intro.length * 0.18 + 0.24;

  const steps = [
    "Read the five weapon cards. One of them is the murder weapon.",
    "Read the clues. Mark what each clue confirms or rules out in the grid.",
    "Use one grid for suspects and weapons, and another for suspects and rooms.",
    "A filled grid row is a suspect, a weapon and a room that belong together.",
    "The row matching both the murder weapon and the scene gives you WHO, WHAT and WHERE.",
  ];
  steps.forEach((step, index) => {
    setFont(doc, 10.5, "bold", "helvetica");
    doc.setTextColor(150, 94, 48);
    doc.text(String(index + 1).padStart(2, "0"), layout.left, layout.y);
    setFont(doc, 10.5, "normal");
    doc.setTextColor(55, 62, 72);
    const lines = wrap(doc, step, layout.contentW - 0.42);
    doc.text(lines, layout.left + 0.42, layout.y);
    layout.y += Math.max(0.34, lines.length * 0.17 + 0.16);
  });

  setFont(doc, 9, "italic");
  doc.setTextColor(110, 118, 130);
  doc.text(
    clean(`${book.title} - ${book.cases.length} cases - answer key at the back`),
    layout.left,
    layout.contentBottom
  );
}

function drawWeaponIcon(doc: Doc, kind: LogicWeapon["kind"], x: number, y: number, size: number, white = false) {
  doc.setDrawColor(45, 51, 58);
  doc.setLineWidth(0.015);
  if (white) doc.setFillColor(255, 255, 255);
  else doc.setFillColor(214, 204, 187);
  if (kind === "fork") {
    doc.line(x + size * 0.25, y + size * 0.2, x + size * 0.25, y + size * 0.82);
    doc.line(x + size * 0.45, y + size * 0.2, x + size * 0.45, y + size * 0.82);
    doc.line(x + size * 0.65, y + size * 0.2, x + size * 0.65, y + size * 0.82);
    doc.line(x + size * 0.25, y + size * 0.28, x + size * 0.65, y + size * 0.28);
    doc.line(x + size * 0.45, y + size * 0.82, x + size * 0.45, y + size * 0.98);
  } else if (kind === "candle") {
    doc.rect(x + size * 0.38, y + size * 0.25, size * 0.24, size * 0.58, "FD");
    doc.triangle(x + size * 0.5, y + size * 0.03, x + size * 0.33, y + size * 0.25, x + size * 0.67, y + size * 0.25, "FD");
  } else if (kind === "pipe") {
    doc.rect(x + size * 0.28, y + size * 0.28, size * 0.44, size * 0.14, "FD");
    doc.rect(x + size * 0.62, y + size * 0.28, size * 0.13, size * 0.6, "FD");
  } else if (kind === "rope") {
    doc.circle(x + size * 0.5, y + size * 0.5, size * 0.27, "S");
    doc.circle(x + size * 0.5, y + size * 0.5, size * 0.2, "S");
    doc.line(x + size * 0.72, y + size * 0.27, x + size * 0.9, y + size * 0.15);
  } else if (kind === "vial") {
    doc.roundedRect(x + size * 0.36, y + size * 0.22, size * 0.28, size * 0.58, 0.05, 0.05, "FD");
    doc.rect(x + size * 0.4, y + size * 0.1, size * 0.2, size * 0.14, "FD");
  } else if (kind === "clock") {
    doc.circle(x + size * 0.5, y + size * 0.5, size * 0.3, "FD");
    doc.line(x + size * 0.5, y + size * 0.5, x + size * 0.5, y + size * 0.3);
    doc.line(x + size * 0.5, y + size * 0.5, x + size * 0.66, y + size * 0.58);
  } else if (kind === "statue") {
    doc.rect(x + size * 0.35, y + size * 0.3, size * 0.3, size * 0.5, "FD");
    doc.circle(x + size * 0.5, y + size * 0.22, size * 0.13, "FD");
    doc.rect(x + size * 0.25, y + size * 0.8, size * 0.5, size * 0.1, "FD");
  } else {
    doc.triangle(x + size * 0.5, y + size * 0.12, x + size * 0.25, y + size * 0.82, x + size * 0.75, y + size * 0.82, "FD");
    doc.rect(x + size * 0.42, y + size * 0.62, size * 0.16, size * 0.25, "FD");
  }
}

function drawWeaponCards(layout: Layout, item: LogicGridCase, y: number) {
  const { doc, left, contentW, settings } = layout;
  const gap = 0.12;
  const cardW = (contentW - gap * 4) / 5;
  const cardH = layout.pageH < 10 ? 1.0 : 1.12;
  const whiteCards = settings.printFriendlyPages !== false;
  item.weapons.forEach((weapon, index) => {
    const x = left + index * (cardW + gap);
    if (whiteCards) doc.setFillColor(255, 255, 255);
    else doc.setFillColor(250, 248, 243);
    doc.setDrawColor(54, 59, 64);
    doc.setLineWidth(0.015);
    doc.roundedRect(x, y, cardW, cardH, 0.08, 0.08, "FD");
    drawWeaponIcon(doc, weapon.kind, x + cardW / 2 - 0.15, y + 0.1, layout.pageH < 10 ? 0.3 : 0.34, whiteCards);
    setFont(doc, layout.pageH < 10 ? 5.8 : 6.5, "bold", "helvetica");
    doc.setTextColor(31, 37, 46);
    const name = wrap(doc, weapon.name, cardW - 0.1);
    doc.text(name.slice(0, 2), x + cardW / 2, y + (layout.pageH < 10 ? 0.5 : 0.58), { align: "center" });
    setFont(doc, layout.pageH < 10 ? 4.8 : 5.2, "normal", "helvetica");
    doc.setTextColor(150, 94, 48);
    doc.text(weapon.weight, x + cardW / 2, y + (layout.pageH < 10 ? 0.68 : 0.78), { align: "center" });
    setFont(doc, layout.pageH < 10 ? 5 : 5.5, "normal");
    doc.setTextColor(75, 82, 91);
    const desc = wrap(doc, weapon.description, cardW - 0.12);
    doc.text(desc.slice(0, 3), x + cardW / 2, y + (layout.pageH < 10 ? 0.79 : 0.9), { align: "center" });
  });
  return cardH;
}

function drawGrid(layout: Layout, item: LogicGridCase, y: number) {
  const { doc, left, rightEdge, contentW } = layout;
  const labelW = Math.max(0.62, Math.min(1.02, contentW * 0.14));
  const answerW = Math.max(0.9, contentW * 0.2);
  const gridX = left + labelW + 0.05;
  const gridW = Math.max(2.7, contentW - labelW - 0.05 - answerW - 0.2);
  const cellW = gridW / 5;
  const rowH = Math.min(layout.pageH < 10 ? 0.32 : 0.4, Math.max(0.24, (layout.contentBottom - y - 0.1) / 10));
  const totalRows = 10;
  const gridH = rowH * totalRows;

  setFont(doc, layout.pageH < 10 ? 5.3 : 6.2, "bold", "helvetica");
  doc.setTextColor(83, 92, 103);
  item.suspects.forEach((suspect, index) => {
    const lines = wrap(doc, suspect, cellW - 0.04);
    doc.text(lines.slice(0, 2), gridX + cellW * index + cellW / 2, y - 0.16, { align: "center" });
  });

  doc.setDrawColor(154, 148, 138);
  doc.setLineWidth(0.007);
  for (let row = 0; row <= totalRows; row += 1) {
    doc.line(gridX, y + row * rowH, gridX + gridW, y + row * rowH);
  }
  for (let col = 0; col <= 5; col += 1) {
    doc.line(gridX + col * cellW, y, gridX + col * cellW, y + gridH);
  }
  doc.setDrawColor(54, 59, 64);
  doc.setLineWidth(0.015);
  doc.rect(gridX, y, gridW, gridH);
  doc.setLineWidth(0.018);
  doc.line(gridX, y + rowH * 5, gridX + gridW, y + rowH * 5);

  setFont(doc, layout.pageH < 10 ? 4.8 : 5.6, "normal", "helvetica");
  doc.setTextColor(55, 62, 72);
  item.weapons.forEach((weapon, index) => {
    const lines = wrap(doc, weapon.name, labelW - 0.06);
    doc.text(lines.slice(0, 2), left, y + rowH * index + rowH / 2, { baseline: "middle" });
  });
  item.locations.forEach((location, index) => {
    const lines = wrap(doc, location, labelW - 0.06);
    doc.text(lines.slice(0, 2), left, y + rowH * (index + 5) + rowH / 2, { baseline: "middle" });
  });

  setFont(doc, layout.pageH < 10 ? 5.4 : 6, "bold", "helvetica");
  doc.setTextColor(150, 94, 48);
  doc.text("WEAPONS", left, y - 0.3);

  setFont(doc, layout.pageH < 10 ? 7 : 9, "bold", "helvetica");
  doc.setTextColor(31, 37, 46);
  const answerX = gridX + gridW + 0.2;
  const availableW = rightEdge - answerX;
  ["WHO?", "WHAT?", "WHERE?"].forEach((label, index) => {
    const lineY = y + Math.min(0.85, rowH * 2.6) + index * Math.min(0.95, rowH * 3);
    doc.text(label, answerX, lineY);
    doc.setDrawColor(54, 59, 64);
    doc.setLineWidth(0.012);
    doc.line(answerX, lineY + 0.16, answerX + availableW, lineY + 0.16);
  });
  return gridH;
}

function drawCase(layout: Layout, item: LogicGridCase) {
  newPage(layout);
  const { doc } = layout;
  setFont(doc, 7.5, "bold", "helvetica");
  doc.setTextColor(150, 94, 48);
  doc.text(`CASE ${String(item.number).padStart(2, "0")}`, layout.left, layout.y);
  layout.y += 0.3;
  setFont(doc, layout.pageH < 10 ? 17 : 20, "bold", "helvetica");
  doc.setTextColor(31, 37, 46);
  doc.text(clean(item.title), layout.left, layout.y);
  layout.y += 0.3;
  setFont(doc, 9, "italic");
  doc.setTextColor(78, 86, 96);
  doc.text(clean(item.subtitle), layout.left, layout.y);
  layout.y += 0.22;
  setFont(doc, 8.5, "normal");
  doc.setTextColor(62, 70, 80);
  const story = wrap(doc, item.story, layout.contentW);
  doc.text(story, layout.left, layout.y);
  layout.y += story.length * 0.16 + 0.2;

  const cardH = drawWeaponCards(layout, item, layout.y);
  layout.y += cardH + 0.18;

  setFont(doc, 8, "bold", "helvetica");
  doc.setTextColor(31, 37, 46);
  doc.text("CLUES & EVIDENCE", layout.left, layout.y);
  layout.y += 0.18;
  setFont(doc, 7.9, "normal", "helvetica");
  doc.setTextColor(55, 62, 72);
  item.clues.forEach((clue) => {
    doc.circle(layout.left + 0.06, layout.y - 0.035, 0.018, "F");
    const lines = wrap(doc, clue.text, layout.contentW - 0.22);
    doc.text(lines, layout.left + 0.2, layout.y);
    layout.y += Math.max(0.16, lines.length * 0.14 + 0.03);
  });

  layout.y = Math.max(layout.y + 0.3, layout.contentBottom - 4.1);
  drawGrid(layout, item, layout.y);
}

function drawAnswerKey(layout: Layout, book: LogicGridBook) {
  newPage(layout);
  const { doc } = layout;
  setFont(doc, 7.5, "bold", "helvetica");
  doc.setTextColor(150, 94, 48);
  doc.text("SOLUTIONS", layout.left, layout.y);
  layout.y += 0.3;
  setFont(doc, 22, "bold", "helvetica");
  doc.setTextColor(31, 37, 46);
  doc.text("Answer key", layout.left, layout.y);
  layout.y += 0.3;
  setFont(doc, 9, "normal");
  doc.setTextColor(78, 86, 96);
  doc.text("Each case has exactly one WHO / WHAT / WHERE solution.", layout.left, layout.y);
  layout.y += 0.4;

  book.cases.forEach((item) => {
    if (layout.y > layout.contentBottom - 0.88) {
      newPage(layout);
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(150, 94, 48);
    doc.text(`CASE ${String(item.number).padStart(2, "0")}`, layout.left, layout.y);
    doc.setFontSize(8.5);
    doc.setTextColor(31, 37, 46);
    doc.text(clean(item.title), layout.left + 0.72, layout.y);
    setFont(doc, 8, "normal");
    doc.setTextColor(55, 62, 72);
    doc.text(clean(`WHO: ${item.suspects[item.solution.suspect]}`), layout.left + 0.2, layout.y + 0.2);
    doc.text(clean(`WHAT: ${item.weapons[item.solution.weapon].name}`), layout.left + 0.2, layout.y + 0.38);
    doc.text(clean(`WHERE: ${item.locations[item.solution.location]}`), layout.left + 0.2, layout.y + 0.56);
    doc.setDrawColor(205, 199, 188);
    doc.setLineWidth(0.008);
    doc.line(layout.left, layout.y + 0.72, layout.rightEdge, layout.y + 0.72);
    layout.y += 0.9;
  });
}

export async function logicGridPdf(book: LogicGridBook, answersOnly = false): Promise<Doc> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const dims = printDimensions(book.settings.printPreset, book.settings.kdpBleed, TRIM.w, TRIM.h);
  const doc = new JsPdf({ unit: "in", format: [dims.pageW, dims.pageH], orientation: "portrait", compress: true });
  doc.setProperties({
    title: answersOnly ? `${book.title} - Answer Key` : book.title,
    subject: "Logic grid mystery book",
    author: book.author || "TryTools",
    creator: "TryTools Logic Grid Mystery Studio",
  });
  const layout = createLayout(doc, book.title, book.settings, book);
  if (answersOnly) {
    drawAnswerKey(layout, book);
    drawFooter(layout);
    return doc;
  }
  drawCover(layout, book);
  drawHowTo(layout, book);
  book.cases.forEach((item) => drawCase(layout, item));
  drawAnswerKey(layout, book);
  drawFooter(layout);
  return doc;
}

export async function downloadLogicGridPdf(book: LogicGridBook, answersOnly = false): Promise<void> {
  const doc = await logicGridPdf(book, answersOnly);
  const base = `${book.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "logic-grid-mysteries"}${answersOnly ? "-answer-key" : ""}.pdf`;
  doc.save(base);
}
