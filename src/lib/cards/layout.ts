import type { DesignSpec } from "../word-search/types";
import { pageSizeFor } from "../word-search/layout";
import { textWidthEm } from "../wordlab/fontMetrics";
import type { LabShape } from "../wordlab/types";
import { CARD_SIZES, type CardDeckPages, type CardFace, type CardOp, type CardRect, type CardSheet, type CardSizeId, type CardTone } from "./types";
import { suitShapes } from "./art";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const GUTTER = 0.14;
const PAGE_MARGIN = 0.4;

function lineWidth(text: string, size: number, design: DesignSpec, bold = false) {
  return textWidthEm(text, design.font, bold) * size;
}

function wrapToWidth(text: string, width: number, size: number, design: DesignSpec, bold = false): string[] {
  const words = String(text ?? "").split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const fits = (value: string) => lineWidth(value, size, design, bold) <= width;
  const lines: string[] = [];
  let current = "";
  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;
    if (fits(candidate)) {
      current = candidate;
      return;
    }
    if (current) {
      lines.push(current);
      current = "";
    }
    if (fits(word)) {
      current = word;
      return;
    }
    let chunk = "";
    for (const character of word) {
      if (chunk && !fits(chunk + character)) {
        lines.push(chunk);
        chunk = character;
      } else {
        chunk += character;
      }
    }
    current = chunk;
  });
  if (current) lines.push(current);
  return lines;
}

type Fit = { size: number; lines: string[]; height: number; lineHeight: number };

function fitParagraph(
  text: string,
  width: number,
  height: number,
  maxSize: number,
  minSize: number,
  design: DesignSpec,
  options: { bold?: boolean; lineHeight?: number } = {}
): Fit {
  const lineHeight = options.lineHeight ?? 1.3;
  let last: Fit = { size: minSize, lines: wrapToWidth(text, width, minSize, design, options.bold), height: 0, lineHeight };
  for (let size = maxSize; size >= minSize; size -= 0.004) {
    const lines = wrapToWidth(text, width, size, design, options.bold);
    const total = lines.length * size * lineHeight;
    last = { size, lines, height: total, lineHeight };
    if (total <= height) return last;
  }
  return last;
}

/** One-line label that shrinks until it fits, then wraps if it still cannot. */
function fitLabel(text: string, width: number, maxSize: number, minSize: number, design: DesignSpec, bold = true): { size: number; lines: string[] } {
  for (let size = maxSize; size >= minSize; size -= 0.004) {
    if (lineWidth(text, size, design, bold) <= width) return { size, lines: [text] };
  }
  return { size: minSize, lines: wrapToWidth(text, width, minSize, design, bold).slice(0, 2) };
}

function frameStyle(design: DesignSpec, rect: CardRect, ops: CardOp[]) {
  const stroke = design.border === "none" ? "line" : "ink";
  const inset = 0.02;
  if (design.border === "double") {
    ops.push({ kind: "rect", x: rect.x, y: rect.y, w: rect.w, h: rect.h, fill: "white", stroke: "ink", width: 0.012, rx: 0.03 });
    ops.push({ kind: "rect", x: rect.x + inset * 3, y: rect.y + inset * 3, w: rect.w - inset * 6, h: rect.h - inset * 6, fill: "none", stroke: "ink", width: 0.005, rx: 0.03 });
    return;
  }
  ops.push({
    kind: "rect",
    x: rect.x,
    y: rect.y,
    w: rect.w,
    h: rect.h,
    fill: "white",
    stroke,
    width: design.border === "none" ? 0.005 : 0.01,
    rx: design.border === "rounded" ? 0.12 : 0.02,
  });
}

function centredText(
  ops: CardOp[],
  text: string,
  cx: number,
  y: number,
  size: number,
  _design: DesignSpec,
  options: { bold?: boolean; italic?: boolean; tone?: CardTone } = {}
) {
  ops.push({
    kind: "text",
    x: cx,
    y,
    text,
    size,
    align: "center",
    bold: options.bold,
    italic: options.italic,
    tone: options.tone ?? "ink",
  });
}

function headingRow(ops: CardOp[], label: string, x: number, y: number, size: number, design: DesignSpec) {
  ops.push({ kind: "text", x, y, text: label.toUpperCase(), size, bold: true, tone: "accent" });
}

function drawStatsCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = rect.w * 0.045;
  const x = rect.x + pad;
  const y = rect.y + pad;
  const w = rect.w - pad * 2;
  const artH = rect.h * 0.5;

  ops.push({ kind: "rect", x, y, w, h: artH, fill: "panel", stroke: "line", width: 0.006 });
  ops.push({ kind: "shape", shapes: face.art ?? [], rect: { x: x + 0.04 * u, y: y + 0.04 * u, w: w - 0.08 * u, h: artH - 0.08 * u } });
  ops.push({ kind: "rect", x, y, w, h: artH, fill: "none", stroke: "ink", width: 0.012 });
  if (face.eyebrow) {
    ops.push({ kind: "text", x: x + 0.07 * u, y: y + 0.13 * u, text: face.eyebrow.toUpperCase(), size: 0.055 * u, bold: true, tone: "ink" });
  }
  if (face.stats?.some((stat) => stat.label.toLowerCase() === "cost")) {
    const cost = face.stats.find((stat) => stat.label.toLowerCase() === "cost")?.value ?? "";
    const cx = x + w - 0.16 * u;
    const cy = y + 0.17 * u;
    ops.push({ kind: "circle", cx, cy, r: 0.14 * u, fill: "accent", stroke: "ink", width: 0.008 });
    centredText(ops, cost, cx, cy + 0.045 * u, 0.11 * u, design, { bold: true, tone: "white" });
  }

  const bannerH = 0.34 * u;
  const bannerY = y + artH - bannerH;
  ops.push({ kind: "rect", x, y: bannerY, w, h: bannerH, fill: "accent", stroke: "ink", width: 0.01 });
  const title = fitLabel(face.title, w - 0.14 * u, 0.15 * u, 0.075 * u, design);
  title.lines.forEach((line, index) => {
    centredText(ops, line, x + w / 2, bannerY + bannerH / 2 + title.size * 0.36 + (index - (title.lines.length - 1) / 2) * title.size * 1.05, title.size, design, {
      bold: true,
      tone: "white",
    });
  });

  const typeLine = [face.badge, face.subtitle].filter(Boolean).join(" · ");
  if (typeLine) {
    ops.push({ kind: "text", x, y: bannerY + bannerH + 0.13 * u, text: typeLine, size: 0.055 * u, italic: true, tone: "soft" });
  }

  const statsH = 0.34 * u;
  const footerH = 0.1 * u;
  const abilityY = bannerY + bannerH + (typeLine ? 0.19 * u : 0.08 * u);
  const abilityH = rect.y + rect.h - pad - footerH - abilityY;
  ops.push({ kind: "rect", x, y: abilityY, w, h: abilityH, fill: "panel", stroke: "line", width: 0.006 });
  const ability = fitParagraph(face.body ?? "", w - 0.16 * u, abilityH - 0.12 * u, 0.095 * u, 0.055 * u, design, { lineHeight: 1.32 });
  ability.lines.forEach((line, index) => {
    ops.push({
      kind: "text",
      x: x + 0.08 * u,
      y: abilityY + 0.08 * u + ability.size * 0.9 + index * ability.size * ability.lineHeight,
      text: line,
      size: ability.size,
      tone: "ink",
    });
  });

  const numbers = (face.stats ?? []).filter((stat) => stat.label.toLowerCase() !== "cost");
  const statY = rect.y + rect.h - pad - footerH - statsH - 0.05 * u;
  numbers.slice(0, 2).forEach((stat, index) => {
    const boxW = (w - 0.06 * u) / Math.max(1, Math.min(2, numbers.length));
    const bx = x + index * (boxW + 0.06 * u);
    ops.push({ kind: "rect", x: bx, y: statY, w: boxW, h: statsH, fill: "white", stroke: "ink", width: 0.012 });
    centredText(ops, stat.label.toUpperCase(), bx + boxW / 2, statY + 0.09 * u, 0.05 * u, design, { bold: true, tone: "soft" });
    centredText(ops, stat.value, bx + boxW / 2, statY + 0.26 * u, 0.15 * u, design, { bold: true });
  });

      ops.push({ kind: "text", x, y: rect.y + rect.h - 0.045 * u, text: face.footerLeft ?? "", size: 0.05 * u, tone: "soft" });
  ops.push({ kind: "text", x: x + w, y: rect.y + rect.h - 0.045 * u, text: face.footerRight ?? "", size: 0.05 * u, align: "right", tone: "soft" });
}

function drawQuoteCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = rect.w * 0.09;
  frameStyle(design, rect, ops);
  ops.push({ kind: "rect", x: rect.x + pad, y: rect.y + pad, w: rect.w - pad * 2, h: rect.h - pad * 2, fill: "none", stroke: "line", width: 0.006 });
  const cx = rect.x + rect.w / 2;
  const innerW = rect.w - pad * 2 - 0.3 * u;
  if (face.eyebrow) {
    centredText(ops, face.eyebrow.toUpperCase(), cx, rect.y + pad + 0.12 * u, 0.06 * u, design, { bold: true, tone: "accent" });
  }
  const message = fitParagraph(face.title, innerW, rect.h * 0.36, 0.24 * u, 0.085 * u, design, { bold: true, lineHeight: 1.32 });
  const messageTop = rect.y + rect.h * 0.18;
  message.lines.forEach((line, index) => {
    centredText(ops, line, cx, messageTop + (index + 1) * message.size * 1.3, message.size, design, { bold: true, tone: "ink" });
  });
  const ruleY = rect.y + rect.h * 0.6;
  ops.push({ kind: "line", x1: cx - 0.35 * u, y1: ruleY, x2: cx + 0.35 * u, y2: ruleY, tone: "line", width: 0.008 });
  ops.push({ kind: "polygon", points: [[cx, ruleY - 0.035 * u], [cx + 0.035 * u, ruleY], [cx, ruleY + 0.035 * u], [cx - 0.035 * u, ruleY]], fill: "accent" });

  if (face.body) {
    headingRow(ops, "Reflect", cx - 0.25 * u, rect.y + rect.h * 0.69, 0.05 * u, design);
    const reflection = fitParagraph(face.body, innerW, rect.h * 0.13, 0.085 * u, 0.055 * u, design, { lineHeight: 1.35 });
    reflection.lines.forEach((line, index) => {
      centredText(ops, line, cx, rect.y + rect.h * 0.69 + 0.14 * u + reflection.size * 0.85 + index * reflection.size * 1.35, reflection.size, design, {
        italic: true,
        tone: "soft",
      });
    });
  }

  const actionY = rect.y + rect.h - pad - 0.42 * u;
  ops.push({ kind: "rect", x: rect.x + pad + 0.08 * u, y: actionY, w: rect.w - pad * 2 - 0.16 * u, h: 0.4 * u, fill: "panel", stroke: "none", rx: 0.06 * u });
  const action = fitParagraph(face.subtitle ?? "", innerW - 0.14 * u, 0.3 * u, 0.075 * u, 0.05 * u, design, { lineHeight: 1.3 });
  action.lines.slice(0, 2).forEach((line, index) => {
    centredText(ops, line, cx, actionY + 0.16 * u + index * action.size * 1.3, action.size, design, { bold: true, tone: "ink" });
  });
  if (face.footerRight) {
    centredText(ops, face.footerRight, cx, rect.y + rect.h - 0.075 * u, 0.05 * u, design, { tone: "soft" });
  }
}

function drawChallengeCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = rect.w * 0.05;
  const x = rect.x + pad;
  const w = rect.w - pad * 2;
  frameStyle(design, rect, ops);
  const bandH = 0.66 * u;
  ops.push({ kind: "rect", x, y: rect.y + pad, w, h: bandH, fill: "accent", stroke: "ink", width: 0.01, rx: 0.05 * u });
  const title = fitParagraph(face.title, w - 0.2 * u, bandH - 0.16 * u, 0.19 * u, 0.085 * u, design, { bold: true, lineHeight: 1.12 });
  title.lines.forEach((line, index) => {
    centredText(ops, line, x + w / 2, rect.y + pad + bandH / 2 + title.size * 0.34 + (index - (title.lines.length - 1) / 2) * title.size * 1.1, title.size, design, {
      bold: true,
      tone: "white",
    });
  });

  let cursor = rect.y + pad + bandH + 0.14 * u;
  if (face.eyebrow) {
    ops.push({ kind: "text", x, y: cursor, text: face.eyebrow.toUpperCase(), size: 0.055 * u, bold: true, tone: "soft" });
  }
  const pips = clamp(face.pips ?? 0, 0, 5);
  if (pips > 0) {
    for (let index = 0; index < 5; index += 1) {
      ops.push({
        kind: "circle",
        cx: x + w - 0.05 * u - index * 0.13 * u,
        cy: cursor - 0.018 * u,
        r: 0.045 * u,
        fill: index < pips ? "accent" : "white",
        stroke: "ink",
        width: 0.008,
      });
    }
  }
  cursor += 0.16 * u;

  if (face.meta) {
    ops.push({ kind: "text", x, y: cursor, text: face.meta, size: 0.06 * u, bold: true, tone: "ink" });
    cursor += 0.16 * u;
  }

  const footerH = 0.12 * u;
  const bodyH = rect.y + rect.h - pad - footerH - cursor;
  const body = fitParagraph(face.body ?? "", w - 0.04 * u, bodyH, 0.11 * u, 0.06 * u, design, { lineHeight: 1.35 });
  body.lines.forEach((line, index) => {
    ops.push({ kind: "text", x, y: cursor + body.size * 0.85 + index * body.size * body.lineHeight, text: line, size: body.size, tone: "ink" });
  });

  if (face.footerLeft) {
    ops.push({ kind: "text", x, y: rect.y + rect.h - 0.062 * u, text: face.footerLeft, size: 0.05 * u, tone: "soft" });
  }
  if (face.footerRight) {
    ops.push({ kind: "text", x: x + w, y: rect.y + rect.h - 0.062 * u, text: face.footerRight, size: 0.05 * u, align: "right", tone: "soft" });
  }
}

function drawDuelCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = rect.w * 0.05;
  frameStyle(design, rect, ops);
  const x = rect.x + pad;
  const w = rect.w - pad * 2;
  const cx = x + w / 2;
  if (face.eyebrow) {
    centredText(ops, face.eyebrow.toUpperCase(), cx, rect.y + pad + 0.13 * u, 0.055 * u, design, { bold: true, tone: "accent" });
  }
  centredText(ops, "Would you rather…", cx, rect.y + pad + 0.3 * u, 0.075 * u, design, { italic: true, tone: "soft" });

  const options = face.choices ?? ["", ""];
  const boxTop = rect.y + pad + 0.4 * u;
  const boxH = (rect.h - (boxTop - rect.y) - pad - 0.44 * u) / 2;
  options.slice(0, 2).forEach((option, index) => {
    const by = boxTop + index * (boxH + 0.34 * u);
    ops.push({ kind: "rect", x, y: by, w, h: boxH, fill: "panel", stroke: "ink", width: 0.01, rx: 0.06 * u });
    const label = fitParagraph(option, w - 0.2 * u, boxH - 0.14 * u, 0.13 * u, 0.06 * u, design, { bold: true, lineHeight: 1.25 });
    label.lines.forEach((line, lineIndex) => {
      centredText(ops, line, cx, by + boxH / 2 + label.size * 0.34 + (lineIndex - (label.lines.length - 1) / 2) * label.size * 1.25, label.size, design, {
        bold: true,
      });
    });
    const badge = index === 0 ? "A" : "B";
    ops.push({ kind: "circle", cx: x + 0.02 * u, cy: by + 0.02 * u, r: 0.05 * u, fill: "accent", stroke: "none" });
    centredText(ops, badge, x + 0.02 * u, by + 0.038 * u, 0.05 * u, design, { bold: true, tone: "white" });
  });

  const dividerY = boxTop + boxH + 0.17 * u;
  ops.push({ kind: "circle", cx, cy: dividerY, r: 0.13 * u, fill: "white", stroke: "ink", width: 0.01 });
  centredText(ops, "OR", cx, dividerY + 0.03 * u, 0.07 * u, design, { bold: true });

  if (face.footerRight) {
    centredText(ops, face.footerRight, cx, rect.y + rect.h - pad - 0.02 * u, 0.05 * u, design, { tone: "soft" });
  }
}

function drawFlashCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = rect.w * 0.09;
  frameStyle(design, rect, ops);
  const cx = rect.x + rect.w / 2;
  const w = rect.w - pad * 2;
  if (face.eyebrow) {
    centredText(ops, face.eyebrow.toUpperCase(), cx, rect.y + pad + 0.1 * u, 0.06 * u, design, { bold: true, tone: "accent" });
  }
  const title = fitParagraph(face.title, w - 0.1 * u, rect.h * 0.5, 0.3 * u, 0.08 * u, design, { bold: true, lineHeight: 1.2 });
  const titleTop = rect.y + rect.h * 0.24;
  title.lines.forEach((line, index) => {
    centredText(ops, line, cx, titleTop + (index + 1) * title.size * 1.2, title.size, design, { bold: true });
  });
  const ruleY = rect.y + rect.h * 0.78;
  ops.push({ kind: "line", x1: cx - w * 0.22, y1: ruleY, x2: cx + w * 0.22, y2: ruleY, tone: "line", width: 0.008 });
  if (face.subtitle) {
    const hint = fitParagraph(face.subtitle, w - 0.1 * u, rect.h * 0.12, 0.075 * u, 0.05 * u, design, { lineHeight: 1.3 });
    hint.lines.slice(0, 2).forEach((line, index) => {
      centredText(ops, line, cx, ruleY + 0.15 * u + index * hint.size * 1.3, hint.size, design, { italic: true, tone: "soft" });
    });
  }
}

function drawFlashBack(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = rect.w * 0.07;
  frameStyle(design, rect, ops);
  const x = rect.x + pad;
  const w = rect.w - pad * 2;
  if (face.title) {
    ops.push({ kind: "text", x, y: rect.y + pad + 0.12 * u, text: face.title, size: 0.08 * u, bold: true, tone: "ink" });
    ops.push({ kind: "line", x1: x, y1: rect.y + pad + 0.2 * u, x2: x + w, y2: rect.y + pad + 0.2 * u, tone: "line", width: 0.008 });
  }
  const bodyTop = rect.y + pad + 0.32 * u;
  const example = face.sections?.[0]?.lines?.join(" ");
  const exampleH = example ? 0.62 * u : 0;
  const bodyH = rect.y + rect.h - pad - exampleH - 0.12 * u - bodyTop;
  const body = fitParagraph(face.body ?? "", w, bodyH, 0.14 * u, 0.06 * u, design, { lineHeight: 1.34 });
  body.lines.forEach((line, index) => {
    ops.push({ kind: "text", x, y: bodyTop + body.size * 0.85 + index * body.size * body.lineHeight, text: line, size: body.size, tone: "ink" });
  });
  if (example) {
    const exTop = rect.y + rect.h - pad - exampleH;
    ops.push({ kind: "line", x1: x, y1: exTop - 0.05 * u, x2: x + w, y2: exTop - 0.05 * u, tone: "line", width: 0.006 });
    ops.push({ kind: "text", x, y: exTop + 0.1 * u, text: "EXAMPLE", size: 0.05 * u, bold: true, tone: "accent" });
    const text = fitParagraph(example, w, exampleH - 0.16 * u, 0.075 * u, 0.05 * u, design, { lineHeight: 1.3 });
    text.lines.slice(0, 3).forEach((line, index) => {
      ops.push({ kind: "text", x, y: exTop + 0.22 * u + index * text.size * 1.3, text: line, size: text.size, italic: true, tone: "soft" });
    });
  }
  if (face.footerRight) {
    ops.push({ kind: "text", x: x + w, y: rect.y + rect.h - 0.05 * u, text: face.footerRight, size: 0.05 * u, align: "right", tone: "soft" });
  }
}

function drawTarotCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = rect.w * 0.055;
  frameStyle(design, rect, ops);
  ops.push({ kind: "rect", x: rect.x + pad, y: rect.y + pad, w: rect.w - pad * 2, h: rect.h - pad * 2, fill: "none", stroke: "line", width: 0.006 });
  const cx = rect.x + rect.w / 2;
  const w = rect.w - pad * 2 - 0.24 * u;
  const numeral = face.eyebrow ?? "";
  if (numeral) {
    centredText(ops, numeral, cx, rect.y + pad + 0.16 * u, 0.07 * u, design, { bold: true, tone: "accent" });
  }
  const bannerY = rect.y + pad + 0.22 * u;
  ops.push({ kind: "rect", x: rect.x + pad + 0.06 * u, y: bannerY, w: rect.w - pad * 2 - 0.12 * u, h: 0.32 * u, fill: "accent", stroke: "ink", width: 0.008 });
  const name = fitLabel(face.title, w, 0.12 * u, 0.06 * u, design);
  centredText(ops, name.lines[0] ?? face.title, cx, bannerY + 0.22 * u, name.size, design, { bold: true, tone: "white" });

  const starY = bannerY + 0.48 * u;
  for (let index = -1; index <= 1; index += 1) {
    const sx = cx + index * 0.38 * u;
    ops.push({
      kind: "polygon",
      points: Array.from({ length: 8 }, (_, point) => {
        const radius = point % 2 === 0 ? 0.05 * u : 0.02 * u;
        const angle = -Math.PI / 2 + (point * Math.PI) / 4;
        return [sx + Math.cos(angle) * radius, starY + Math.sin(angle) * radius] as [number, number];
      }),
      fill: index === 0 ? "accent" : "none",
      stroke: "ink",
      width: 0.006,
    });
  }

  if (face.subtitle) {
    const keywords = fitParagraph(face.subtitle, w, 0.24 * u, 0.06 * u, 0.045 * u, design, { lineHeight: 1.3 });
    keywords.lines.slice(0, 2).forEach((line, index) => {
      centredText(ops, line, cx, starY + 0.2 * u + index * keywords.size * 1.3, keywords.size, design, { italic: true, tone: "soft" });
    });
  }

  const upperTop = starY + (face.subtitle ? 0.5 * u : 0.28 * u);
  const sectionH = (rect.y + rect.h - pad - 0.16 * u - upperTop) / 2 - 0.06 * u;
  ops.push({ kind: "line", x1: cx - w * 0.35, y1: upperTop - 0.08 * u, x2: cx + w * 0.35, y2: upperTop - 0.08 * u, tone: "line", width: 0.005 });
  headingRow(ops, "Upright", rect.x + pad + 0.12 * u, upperTop + 0.08 * u, 0.05 * u, design);
  const upright = fitParagraph(face.body ?? "", w, sectionH, 0.075 * u, 0.045 * u, design, { lineHeight: 1.32 });
  upright.lines.forEach((line, index) => {
    ops.push({ kind: "text", x: rect.x + pad + 0.12 * u, y: upperTop + 0.2 * u + index * upright.size * 1.32, text: line, size: upright.size, tone: "ink" });
  });

  const lowerTop = upperTop + sectionH + 0.26 * u;
  headingRow(ops, "Reversed", rect.x + pad + 0.12 * u, lowerTop, 0.05 * u, design);
  const reversed = fitParagraph(face.sections?.[0]?.lines?.join(" ") ?? "", w, sectionH - 0.1 * u, 0.075 * u, 0.045 * u, design, { lineHeight: 1.32 });
  reversed.lines.forEach((line, index) => {
    ops.push({ kind: "text", x: rect.x + pad + 0.12 * u, y: lowerTop + 0.12 * u + index * reversed.size * 1.32, text: line, size: reversed.size, italic: true, tone: "soft" });
  });

  if (face.footerRight) {
    centredText(ops, face.footerRight, cx, rect.y + rect.h - 0.07 * u, 0.05 * u, design, { tone: "soft" });
  }
}

function drawRecipeCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = rect.w * 0.035;
  frameStyle(design, rect, ops);
  const x = rect.x + pad;
  const w = rect.w - pad * 2;
  const title = fitLabel(face.title, w * 0.62, 0.2 * u, 0.09 * u, design);
  ops.push({ kind: "text", x, y: rect.y + pad + 0.16 * u, text: title.lines[0] ?? face.title, size: title.size, bold: true, tone: "ink" });
  if (face.meta) {
    ops.push({ kind: "text", x: x + w, y: rect.y + pad + 0.16 * u, text: face.meta, size: 0.065 * u, align: "right", tone: "soft" });
  }
  ops.push({ kind: "line", x1: x, y1: rect.y + pad + 0.28 * u, x2: x + w, y2: rect.y + pad + 0.28 * u, tone: "line", width: 0.008 });

  const columns = face.sections ?? [];
  const gap = 0.16 * u;
  const colW = (w - gap) / 2;
  const top = rect.y + pad + 0.4 * u;
  const columnH = rect.y + rect.h - pad - 0.12 * u - top;
  columns.slice(0, 2).forEach((column, index) => {
    const cx = x + index * (colW + gap);
    headingRow(ops, column.title, cx, top, 0.06 * u, design);
    ops.push({ kind: "line", x1: cx, y1: top + 0.05 * u, x2: cx + colW, y2: top + 0.05 * u, tone: "line", width: 0.004 });
    const size = column.lines.length > 8 ? 0.058 : column.lines.length > 5 ? 0.066 : 0.076;
    let y = top + 0.2 * u;
    column.lines.forEach((line, lineIndex) => {
      const prefix = index === 1 ? `${lineIndex + 1}. ` : "• ";
      const wrapped = fitParagraph(`${prefix}${line}`, colW, size * 1.6, size * u, 0.045 * u, design, { lineHeight: 1.3 });
      wrapped.lines.slice(0, 4).forEach((text, wrapIndex) => {
        ops.push({ kind: "text", x: cx, y: y + wrapIndex * wrapped.size * 1.3, text, size: wrapped.size, tone: "ink" });
      });
      y += wrapped.lines.length * wrapped.size * 1.3 + 0.04 * u;
    });
  });

  if (face.footerRight) {
    ops.push({ kind: "text", x: x + w, y: rect.y + rect.h - 0.05 * u, text: face.footerRight, size: 0.05 * u, align: "right", tone: "soft" });
  }
}

function recolorInk(shapes: LabShape[], ink: "ink" | "accent"): LabShape[] {
  return shapes.map((shape) => {
    if (shape.kind === "rect") return { ...shape, fill: shape.fill === "ink" ? ink : shape.fill };
    if (shape.kind === "circle") return { ...shape, fill: shape.fill === "ink" ? ink : shape.fill };
    if (shape.kind === "polygon") return { ...shape, fill: shape.fill === "ink" ? ink : shape.fill };
    return shape;
  });
}

const PIPS: Record<string, [number, number][]> = {
  A: [[50, 50]],
  "2": [[50, 26], [50, 74]],
  "3": [[50, 24], [50, 50], [50, 76]],
  "4": [[30, 26], [70, 26], [30, 74], [70, 74]],
  "5": [[30, 24], [70, 24], [50, 50], [30, 76], [70, 76]],
  "6": [[30, 22], [70, 22], [30, 50], [70, 50], [30, 78], [70, 78]],
  "7": [[30, 20], [70, 20], [50, 34], [30, 52], [70, 52], [30, 80], [70, 80]],
  "8": [[30, 20], [70, 20], [50, 34], [30, 50], [70, 50], [50, 66], [30, 80], [70, 80]],
  "9": [[30, 18], [70, 18], [30, 40], [70, 40], [50, 50], [30, 60], [70, 60], [30, 82], [70, 82]],
  "10": [[30, 18], [70, 18], [50, 29], [30, 40], [70, 40], [30, 60], [70, 60], [50, 71], [30, 82], [70, 82]],
};

function drawPlayingCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = 0.07 * u;
  ops.push({ kind: "rect", x: rect.x, y: rect.y, w: rect.w, h: rect.h, fill: "white", stroke: "ink", width: 0.012, rx: 0.1 * u });
  const suit = face.suit ?? "spades";
  const rank = face.rank ?? "A";
  const inkSuit = suit === "hearts" || suit === "diamonds" ? "accent" : "ink";
  const cornerRank = rank === "JOKER" ? "J" : rank;
  const corner = (cx: number, cy: number, rotate: number) => {
    ops.push({ kind: "text", x: cx, y: cy, text: cornerRank, size: 0.17 * u, align: "center", bold: true, tone: inkSuit, rotate });
    ops.push({
      kind: "shape",
      shapes: recolorInk(suitShapes(suit, 50, 50, 40), inkSuit),
      rect: { x: cx - 0.06 * u, y: cy + 0.02 * u, w: 0.12 * u, h: 0.12 * u },
    });
  };
  corner(rect.x + pad + 0.1 * u, rect.y + pad + 0.12 * u, 0);
  corner(rect.x + rect.w - pad - 0.1 * u, rect.y + rect.h - pad - 0.16 * u, 180);

  const artRect = { x: rect.x + rect.w * 0.2, y: rect.y + rect.h * 0.16, w: rect.w * 0.6, h: rect.h * 0.68 };
  if (rank === "JOKER") {
    ops.push({ kind: "rect", x: artRect.x, y: artRect.y + artRect.h * 0.18, w: artRect.w, h: artRect.h * 0.6, fill: "panel", stroke: "ink", width: 0.008, rx: 0.05 * u });
    centredText(ops, "JOKER", artRect.x + artRect.w / 2, artRect.y + artRect.h * 0.46, 0.16 * u, design, { bold: true, tone: inkSuit });
    centredText(ops, "WILD", artRect.x + artRect.w / 2, artRect.y + artRect.h * 0.55, 0.06 * u, design, { tone: "soft" });
    ops.push({
      kind: "shape",
      shapes: recolorInk(suitShapes(suit, 50, 50, 44), inkSuit),
      rect: { x: artRect.x + artRect.w / 2 - 0.09 * u, y: artRect.y + artRect.h * 0.62, w: 0.18 * u, h: 0.18 * u },
    });
  } else if (PIPS[rank]) {
    const positions = PIPS[rank];
    const scale = positions.length > 5 ? 0.8 : 1;
    positions.forEach(([px, py]) => {
      const cx = artRect.x + (px / 100) * artRect.w;
      const cy = artRect.y + (py / 100) * artRect.h;
      ops.push({
        kind: "shape",
        shapes: recolorInk(suitShapes(suit, 50, 50, 44), inkSuit),
        rect: { x: cx - 0.09 * u * scale, y: cy - 0.09 * u * scale, w: 0.18 * u * scale, h: 0.18 * u * scale },
      });
    });
  } else {
    ops.push({ kind: "rect", x: artRect.x, y: artRect.y + artRect.h * 0.12, w: artRect.w, h: artRect.h * 0.72, fill: "panel", stroke: "ink", width: 0.008, rx: 0.05 * u });
    ops.push({ kind: "text", x: artRect.x + artRect.w / 2, y: artRect.y + artRect.h * 0.66, text: rank, size: 0.55 * u, align: "center", bold: true, tone: inkSuit });
    ops.push({
      kind: "shape",
      shapes: recolorInk(suitShapes(suit, 50, 50, 44), inkSuit),
      rect: { x: artRect.x + artRect.w / 2 - 0.1 * u, y: artRect.y + artRect.h * 0.74, w: 0.2 * u, h: 0.2 * u },
    });
  }
}

function drawCardBack(kind: "generic" | "playing" | "memory", face: CardFace | undefined, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  frameStyle(design, rect, ops);
  ops.push({ kind: "rect", x: rect.x + 0.08 * u, y: rect.y + 0.08 * u, w: rect.w - 0.16 * u, h: rect.h - 0.16 * u, fill: "panel", stroke: "line", width: 0.006, rx: 0.05 * u });
  const step = 0.22 * u;
  for (let x = rect.x + 0.2 * u; x < rect.x + rect.w - 0.16 * u; x += step) {
    for (let y = rect.y + 0.2 * u; y < rect.y + rect.h - 0.16 * u; y += step) {
      ops.push({ kind: "circle", cx: x, cy: y, r: 0.022 * u, fill: "accent", stroke: "none" });
    }
  }
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  ops.push({ kind: "rect", x: cx - 0.34 * u, y: cy - 0.34 * u, w: 0.68 * u, h: 0.68 * u, fill: "white", stroke: "ink", width: 0.01, rx: 0.05 * u });
  ops.push({ kind: "polygon", points: [[cx, cy - 0.2 * u], [cx + 0.2 * u, cy], [cx, cy + 0.2 * u], [cx - 0.2 * u, cy]], fill: "accent", stroke: "none" });
  if (face?.title) {
    centredText(ops, face.title, cx, cy + 0.28 * u, 0.055 * u, design, { bold: true, tone: "soft" });
  }
  if (kind === "playing" && face?.suit) {
    ops.push({ kind: "shape", shapes: suitShapes(face.suit, 50, 50, 40), rect: { x: cx - 0.08 * u, y: cy - 0.08 * u, w: 0.16 * u, h: 0.16 * u } });
  }
}

function drawMemoryCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = rect.w * 0.06;
  frameStyle(design, rect, ops);
  const artRect = { x: rect.x + pad, y: rect.y + pad, w: rect.w - pad * 2, h: rect.h - pad * 2 - 0.26 * u };
  ops.push({ kind: "shape", shapes: face.art ?? [], rect: artRect });
  if (face.title) {
    const label = fitLabel(face.title, rect.w - pad * 2, 0.1 * u, 0.055 * u, design);
    centredText(ops, label.lines[0], rect.x + rect.w / 2, rect.y + rect.h - 0.075 * u, label.size, design, { bold: true });
  }
}

function inviteOrnament(ops: CardOp[], cx: number, y: number, halfWidth: number, size: number) {
  const gap = size * 0.9;
  ops.push({ kind: "line", x1: cx - halfWidth, y1: y, x2: cx - gap, y2: y, tone: "line", width: 0.007 });
  ops.push({ kind: "line", x1: cx + gap, y1: y, x2: cx + halfWidth, y2: y, tone: "line", width: 0.007 });
  ops.push({
    kind: "polygon",
    points: [[cx, y - size], [cx + size, y], [cx, y + size], [cx - size, y]],
    fill: "accent",
  });
}

/** Classic centred invitation: fine double frame, ornament, names, date and details. */
function drawInviteCard(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = Math.min(rect.w, rect.h) * 0.085;
  frameStyle(design, rect, ops);
  ops.push({
    kind: "rect",
    x: rect.x + pad * 0.52,
    y: rect.y + pad * 0.52,
    w: rect.w - pad * 1.04,
    h: rect.h - pad * 1.04,
    fill: "none",
    stroke: "line",
    width: 0.007,
  });

  const cx = rect.x + rect.w / 2;
  const innerW = rect.w - pad * 3;
  const areaTop = rect.y + pad * 1.25;
  const areaBottom = rect.y + rect.h - pad * 1.25;
  const available = areaBottom - areaTop;
  const base = Math.min(rect.w / 5, rect.h / 6.2) * u;
  const headlineLines = String(face.headline ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const details = (face.details ?? []).map((line) => line.trim()).filter(Boolean);
  const out: CardOp[] = [];

  type Row = { gap: number; height: number; draw: (top: number) => void };

  function layout(k: number): { rows: Row[]; height: number; s: number } {
    const s = base * k;
    const rows: Row[] = [];
    const diamond = 0.04 * s;
    const ruleHalf = Math.min(innerW * 0.3, 0.9 * s);

    const pushOrnament = (gap: number) => {
      rows.push({
        gap,
        height: diamond * 2,
        draw: (top) => inviteOrnament(out, cx, top + diamond, ruleHalf, diamond),
      });
    };

    if (face.eyebrow) {
      const text = face.eyebrow.toUpperCase();
      const fit = fitLabel(text, innerW, 0.105 * s, 0.06 * s, design);
      rows.push({
        gap: 0,
        height: fit.size,
        draw: (top) => centredText(out, fit.lines[0] ?? text, cx, top + fit.size * 0.82, fit.size, design, { bold: true, tone: "accent" }),
      });
    }

    pushOrnament(0.4);

    if (face.subtitle) {
      const fit = fitParagraph(face.subtitle, innerW, 0.62 * s, 0.145 * s, 0.09 * s, design, { lineHeight: 1.32 });
      rows.push({
        gap: 0.5,
        height: fit.lines.length * fit.size * 1.32,
        draw: (top) => {
          fit.lines.forEach((line, index) =>
            centredText(out, line, cx, top + fit.size * 0.82 + index * fit.size * 1.32, fit.size, design, { italic: true, tone: "soft" })
          );
        },
      });
    }

    const nameFit = fitParagraph(face.title, innerW, 1.3 * s, 0.34 * s, 0.16 * s, design, { bold: true, lineHeight: 1.08 });
    rows.push({
      gap: 0.45,
      height: nameFit.lines.length * nameFit.size * 1.08,
      draw: (top) => {
        nameFit.lines.forEach((line, index) =>
          centredText(out, line, cx, top + nameFit.size * 0.84 + index * nameFit.size * 1.08, nameFit.size, design, { bold: true, tone: "ink" })
        );
      },
    });

    pushOrnament(0.45);

    if (headlineLines.length) {
      const dateFits = headlineLines.map((line) =>
        fitParagraph(line, innerW, 0.62 * s, 0.16 * s, 0.1 * s, design, { lineHeight: 1.28 })
      );
      const dateGap = 0.04 * s;
      const dateHeight = dateFits.reduce((sum, fit) => sum + fit.lines.length * fit.size * 1.28, 0) + dateGap * Math.max(0, dateFits.length - 1);
      rows.push({
        gap: 0.5,
        height: dateHeight,
        draw: (top) => {
          let cursor = top;
          dateFits.forEach((fit) => {
            fit.lines.forEach((line, index) =>
              centredText(out, line, cx, cursor + fit.size * 0.82 + index * fit.size * 1.28, fit.size, design, { tone: "ink" })
            );
            cursor += fit.lines.length * fit.size * 1.28 + dateGap;
          });
        },
      });
    }

    if (details.length) {
      const detailFits = details.slice(0, 8).map((line) =>
        fitParagraph(line, innerW, 0.4 * s, 0.125 * s, 0.075 * s, design, { lineHeight: 1.32 })
      );
      const detailGap = 0.035 * s;
      const detailHeight = detailFits.reduce((sum, fit) => sum + fit.lines.length * fit.size * 1.32, 0) + detailGap * Math.max(0, detailFits.length - 1);
      rows.push({
        gap: 0.65,
        height: detailHeight,
        draw: (top) => {
          let cursor = top;
          detailFits.forEach((fit) => {
            fit.lines.forEach((line, index) =>
              centredText(out, line, cx, cursor + fit.size * 0.82 + index * fit.size * 1.32, fit.size, design, { tone: "ink" })
            );
            cursor += fit.lines.length * fit.size * 1.32 + detailGap;
          });
        },
      });
    }

    const height = rows.reduce((sum, row) => sum + row.gap * s + row.height, 0);
    return { rows, height, s };
  }

  let chosen = layout(1);
  if (chosen.height > available) {
    for (let k = 0.97; k >= 0.5; k -= 0.03) {
      const trial = layout(k);
      chosen = trial;
      if (trial.height <= available) break;
    }
  }

  let cursor = areaTop + Math.max(0, (available - chosen.height) * 0.48);
  chosen.rows.forEach((row) => {
    cursor += row.gap * chosen.s;
    row.draw(cursor);
    cursor += row.height;
  });
  out.forEach((op) => ops.push(op));
}

/** Matching invitation back: monogram ring, names, ornament and date. */
function drawInviteBack(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const pad = Math.min(rect.w, rect.h) * 0.085;
  frameStyle(design, rect, ops);
  ops.push({
    kind: "rect",
    x: rect.x + pad * 0.52,
    y: rect.y + pad * 0.52,
    w: rect.w - pad * 1.04,
    h: rect.h - pad * 1.04,
    fill: "none",
    stroke: "line",
    width: 0.007,
  });

  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const s = Math.min(rect.w / 5, rect.h / 6.2) * u;
  const innerW = rect.w - pad * 3;

  const monogramY = cy - 0.55 * s;
  const radius = 0.36 * s;
  ops.push({ kind: "circle", cx, cy: monogramY, r: radius, fill: "none", stroke: "accent", width: 0.012 });
  if (face.badge) {
    const mono = fitLabel(face.badge, radius * 1.55, 0.18 * s, 0.09 * s, design);
    centredText(ops, mono.lines[0] ?? face.badge, cx, monogramY + mono.size * 0.36, mono.size, design, { bold: true, tone: "accent" });
  }

  const nameFit = fitParagraph(face.title ?? "", innerW, 0.5 * s, 0.22 * s, 0.1 * s, design, { bold: true, lineHeight: 1.1 });
  let cursor = cy - 0.06 * s;
  nameFit.lines.forEach((line, index) => {
    centredText(ops, line, cx, cursor + nameFit.size * 0.84 + index * nameFit.size * 1.1, nameFit.size, design, { bold: true, tone: "ink" });
  });
  cursor += nameFit.lines.length * nameFit.size * 1.1 + 0.1 * s;

  inviteOrnament(ops, cx, cursor + 0.04 * s, Math.min(innerW * 0.28, 0.8 * s), 0.035 * s);
  cursor += 0.24 * s;

  const dateLines = String(face.headline ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  dateLines.slice(0, 3).forEach((line) => {
    const fit = fitParagraph(line, innerW, 0.24 * s, 0.095 * s, 0.065 * s, design, { lineHeight: 1.3 });
    fit.lines.forEach((text, index) => {
      centredText(ops, text, cx, cursor + fit.size * 0.82 + index * fit.size * 1.3, fit.size, design, { tone: "soft" });
    });
    cursor += fit.lines.length * fit.size * 1.3 + 0.02 * s;
  });

  if (face.eyebrow) {
    centredText(ops, face.eyebrow.toUpperCase(), cx, rect.y + rect.h - pad * 1.45, 0.075 * s, design, { bold: true, tone: "accent" });
  }
}

function simpleFrame(rect: CardRect, design: DesignSpec, ops: CardOp[], inset: number, gap: number) {
  if (design.border === "none") return;
  ops.push({
    kind: "rect",
    x: rect.x + inset,
    y: rect.y + inset,
    w: rect.w - inset * 2,
    h: rect.h - inset * 2,
    fill: "none",
    stroke: "ink",
    width: 0.011,
  });
  if (design.border === "double") {
    ops.push({
      kind: "rect",
      x: rect.x + inset + gap,
      y: rect.y + inset + gap,
      w: rect.w - (inset + gap) * 2,
      h: rect.h - (inset + gap) * 2,
      fill: "none",
      stroke: "ink",
      width: 0.005,
    });
  }
}

/** Folded place card or flat escort card panel: ornament, name and an optional table line. */
function drawPlacePanel(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const base = Math.min(rect.w / 3.5, rect.h / 2) * u;
  const pad = Math.min(rect.w, rect.h) * 0.055;
  ops.push({ kind: "rect", x: rect.x, y: rect.y, w: rect.w, h: rect.h, fill: "white" });
  simpleFrame(rect, design, ops, pad * 0.55, 0.055 * base);
  const cx = rect.x + rect.w / 2;
  const innerW = rect.w - pad * 3.4;
  const areaTop = rect.y + pad * 1.35;
  const areaBottom = rect.y + rect.h - pad * 1.35;
  const available = areaBottom - areaTop;
  const out: CardOp[] = [];

  const nameFit = fitParagraph(face.title, innerW, available * 0.68, 0.37 * base, 0.105 * base, design, { bold: true, lineHeight: 1.08 });
  const nameLines = nameFit.lines.slice(0, 3);
  const tableFit = face.subtitle
    ? fitParagraph(face.subtitle, innerW, available * 0.2, 0.1 * base, 0.06 * base, design, { lineHeight: 1.25 })
    : null;
  const tableLines = tableFit ? tableFit.lines.slice(0, 2) : [];
  const ornamentSize = 0.03 * base;
  const ornamentH = ornamentSize * 2;
  const gapAfterOrnament = 0.11 * base;
  const gapBeforeTable = tableLines.length ? 0.09 * base : 0;
  const nameH = nameLines.length * nameFit.size * 1.08;
  const tableH = tableLines.length * (tableFit?.size ?? 0) * 1.25;
  const total = ornamentH + gapAfterOrnament + nameH + gapBeforeTable + tableH;
  let cursor = areaTop + Math.max(0, (available - total) * 0.46);

  inviteOrnament(out, cx, cursor + ornamentSize, Math.min(innerW * 0.2, 0.46 * base), ornamentSize);
  cursor += ornamentH + gapAfterOrnament;
  nameLines.forEach((line, index) => {
    centredText(out, line, cx, cursor + nameFit.size * 0.82 + index * nameFit.size * 1.08, nameFit.size, design, { bold: true, tone: "ink" });
  });
  cursor += nameH + gapBeforeTable;
  tableLines.forEach((line, index) => {
    centredText(out, line, cx, cursor + (tableFit?.size ?? 0) * 0.82 + index * (tableFit?.size ?? 0) * 1.25, tableFit?.size ?? 0, design, {
      bold: true,
      tone: "accent",
    });
  });
  out.forEach((op) => ops.push(op));
}

/** Folded table number tent panel: small “Table” label over a big numeral. */
function drawTableNumber(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const base = Math.min(rect.w / 4, rect.h / 2.5) * u;
  const pad = Math.min(rect.w, rect.h) * 0.06;
  ops.push({ kind: "rect", x: rect.x, y: rect.y, w: rect.w, h: rect.h, fill: "white" });
  simpleFrame(rect, design, ops, pad * 0.55, 0.06 * base);
  const cx = rect.x + rect.w / 2;
  const innerW = rect.w - pad * 3.2;
  const label = (face.eyebrow ?? "Table").toUpperCase();
  const labelSize = 0.085 * base;
  const labelY = rect.y + pad * 0.95 + labelSize;
  centredText(ops, label, cx, labelY, labelSize, design, { bold: true, tone: "accent" });
  const top = labelY + 0.12 * base;
  const bottom = rect.y + rect.h - pad * 0.95;
  let size = Math.min((bottom - top) / 0.78, 1.7 * base);
  while (size > 0.3 * base && lineWidth(face.title, size, design, true) > innerW) size -= 0.02 * base;
  const cy = (top + bottom) / 2;
  centredText(ops, face.title, cx, cy + size * 0.36, size, design, { bold: true, tone: "ink" });
}

/** Welcome sign poster: big heading, names, date and details that scale with the page. */
function drawWelcomeSign(face: CardFace, rect: CardRect, design: DesignSpec, ops: CardOp[], unit: number) {
  const u = unit;
  const base = Math.min(rect.w / 5, rect.h / 6.2) * u;
  const pad = Math.min(rect.w, rect.h) * 0.075;
  ops.push({ kind: "rect", x: rect.x, y: rect.y, w: rect.w, h: rect.h, fill: "white" });
  simpleFrame(rect, design, ops, pad * 0.4, 0.09 * base);
  const cx = rect.x + rect.w / 2;
  const innerW = rect.w - pad * 3;
  const areaTop = rect.y + pad * 1.35;
  const areaBottom = rect.y + rect.h - pad * 1.35;
  const available = areaBottom - areaTop;
  const headlineLines = String(face.headline ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const details = (face.details ?? []).map((line) => line.trim()).filter(Boolean).slice(0, 6);
  const out: CardOp[] = [];
  type Row = { gap: number; height: number; draw: (top: number) => void };

  function layout(k: number): { rows: Row[]; height: number; s: number } {
    const s = base * k;
    const rows: Row[] = [];
    const diamond = 0.04 * s;
    const ruleHalf = Math.min(innerW * 0.24, 1.0 * s);

    const pushOrnament = (gap: number) => {
      rows.push({
        gap,
        height: diamond * 2,
        draw: (top) => inviteOrnament(out, cx, top + diamond, ruleHalf, diamond),
      });
    };

    const heading = fitParagraph(face.title, innerW, 1.35 * s, 0.44 * s, 0.2 * s, design, { bold: true, lineHeight: 1.04 });
    rows.push({
      gap: 0,
      height: heading.lines.length * heading.size * 1.04,
      draw: (top) => {
        heading.lines.forEach((line, index) =>
          centredText(out, line, cx, top + heading.size * 0.84 + index * heading.size * 1.04, heading.size, design, { bold: true, tone: "ink" })
        );
      },
    });

    pushOrnament(0.42);

    if (face.subtitle) {
      const names = fitParagraph(face.subtitle, innerW, 0.7 * s, 0.24 * s, 0.12 * s, design, { bold: true, lineHeight: 1.15 });
      rows.push({
        gap: 0.42,
        height: names.lines.length * names.size * 1.15,
        draw: (top) => {
          names.lines.forEach((line, index) =>
            centredText(out, line, cx, top + names.size * 0.84 + index * names.size * 1.15, names.size, design, { bold: true, tone: "accent" })
          );
        },
      });
    }

    if (headlineLines.length) {
      const dateFits = headlineLines.map((line) =>
        fitParagraph(line, innerW, 0.5 * s, 0.17 * s, 0.1 * s, design, { lineHeight: 1.3 })
      );
      const dateGap = 0.03 * s;
      const dateH = dateFits.reduce((sum, fit) => sum + fit.lines.length * fit.size * 1.3, 0) + dateGap * Math.max(0, dateFits.length - 1);
      rows.push({
        gap: 0.55,
        height: dateH,
        draw: (top) => {
          let cursor = top;
          dateFits.forEach((fit) => {
            fit.lines.forEach((line, index) =>
              centredText(out, line, cx, cursor + fit.size * 0.82 + index * fit.size * 1.3, fit.size, design, { tone: "ink" })
            );
            cursor += fit.lines.length * fit.size * 1.3 + dateGap;
          });
        },
      });
    }

    if (details.length) {
      const detailFits = details.map((line) =>
        fitParagraph(line, innerW, 0.34 * s, 0.125 * s, 0.075 * s, design, { lineHeight: 1.34 })
      );
      const detailGap = 0.03 * s;
      const detailH = detailFits.reduce((sum, fit) => sum + fit.lines.length * fit.size * 1.34, 0) + detailGap * Math.max(0, detailFits.length - 1);
      rows.push({
        gap: 0.6,
        height: detailH,
        draw: (top) => {
          let cursor = top;
          detailFits.forEach((fit) => {
            fit.lines.forEach((line, index) =>
              centredText(out, line, cx, cursor + fit.size * 0.82 + index * fit.size * 1.34, fit.size, design, { tone: "soft" })
            );
            cursor += fit.lines.length * fit.size * 1.34 + detailGap;
          });
        },
      });
    }

    const height = rows.reduce((sum, row) => sum + row.gap * s + row.height, 0);
    return { rows, height, s };
  }

  let chosen = layout(1);
  if (chosen.height > available) {
    for (let k = 0.97; k >= 0.45; k -= 0.03) {
      const trial = layout(k);
      chosen = trial;
      if (trial.height <= available) break;
    }
  }

  let cursor = areaTop + Math.max(0, (available - chosen.height) * 0.48);
  chosen.rows.forEach((row) => {
    cursor += row.gap * chosen.s;
    row.draw(cursor);
    cursor += row.height;
  });
  out.forEach((op) => ops.push(op));
}

export function cardOps(face: CardFace, rect: CardRect, design: DesignSpec, unit = 1): CardOp[] {
  const ops: CardOp[] = [];
  if (face.style === "stat") drawStatsCard(face, rect, design, ops, unit);
  else if (face.style === "quote") drawQuoteCard(face, rect, design, ops, unit);
  else if (face.style === "challenge") drawChallengeCard(face, rect, design, ops, unit);
  else if (face.style === "duel") drawDuelCard(face, rect, design, ops, unit);
  else if (face.style === "flash") drawFlashCard(face, rect, design, ops, unit);
  else if (face.style === "flashBack") drawFlashBack(face, rect, design, ops, unit);
  else if (face.style === "tarot") drawTarotCard(face, rect, design, ops, unit);
  else if (face.style === "recipe") drawRecipeCard(face, rect, design, ops, unit);
  else if (face.style === "playing") drawPlayingCard(face, rect, design, ops, unit);
  else if (face.style === "memory") drawMemoryCard(face, rect, design, ops, unit);
  else if (face.style === "playingBack") drawCardBack("playing", face, rect, design, ops, unit);
  else if (face.style === "memoryBack") drawCardBack("memory", face, rect, design, ops, unit);
  else if (face.style === "invite") drawInviteCard(face, rect, design, ops, unit);
  else if (face.style === "inviteBack") drawInviteBack(face, rect, design, ops, unit);
  else if (face.style === "tentName") drawPlacePanel(face, rect, design, ops, unit);
  else if (face.style === "tentNumber") drawTableNumber(face, rect, design, ops, unit);
  else if (face.style === "sign") drawWelcomeSign(face, rect, design, ops, unit);
  else frameStyle(design, rect, ops);
  return ops;
}

function cutMarks(rect: CardRect, ops: CardOp[]) {
  const length = 0.07;
  const gap = 0.03;
  const corners: [number, number, number, number][] = [
    [rect.x, rect.y, -1, -1],
    [rect.x + rect.w, rect.y, 1, -1],
    [rect.x, rect.y + rect.h, -1, 1],
    [rect.x + rect.w, rect.y + rect.h, 1, 1],
  ];
  corners.forEach(([x, y, dx, dy]) => {
    ops.push({ kind: "line", x1: x + dx * gap, y1: y, x2: x + dx * (gap + length), y2: y, tone: "line", width: 0.005, dash: [0.03, 0.02] });
    ops.push({ kind: "line", x1: x, y1: y + dy * gap, x2: x, y2: y + dy * (gap + length), tone: "line", width: 0.005, dash: [0.03, 0.02] });
  });
}

function sheetFooter(design: DesignSpec, pageW: number, pageH: number, margin: number, pageNumber: number, pageCount: number, ops: CardOp[], note?: string) {
  if (note) {
    ops.push({ kind: "text", x: pageW / 2, y: pageH - margin * 0.5, text: note, size: 0.065, align: "center", tone: "soft" });
  }
  if (design.footerText) {
    ops.push({ kind: "text", x: margin, y: pageH - margin * 0.35, text: design.footerText, size: 0.065, tone: "soft" });
  }
  if (design.pageNumbers) {
    ops.push({ kind: "text", x: pageW - margin, y: pageH - margin * 0.35, text: `${pageNumber} / ${pageCount}`, size: 0.065, align: "right", tone: "soft" });
  }
}

export type DeckPrintOptions = {
  faces: CardFace[];
  backs?: CardFace[];
  cardSize: CardSizeId;
  design: DesignSpec;
  includeBacks: boolean;
  cutMarks: boolean;
  /** Book pages print their own footer, so card sheets can leave it off. */
  sheetFooter?: boolean;
};

/** Lays the deck out across pages of cards, front sheets first, then mirrored back sheets. */
export function buildDeckPages({ faces, backs, cardSize, design, includeBacks, cutMarks: wantCuts, sheetFooter: wantFooter = true }: DeckPrintOptions): CardDeckPages {
  const size = CARD_SIZES[cardSize];
  const { width: pageW, height: pageH } = pageSizeFor(design);
  const margin = clamp(Math.min(pageW, pageH) * 0.045, 0.3, 0.55);
  const contentW = pageW - margin * 2;
  const contentH = pageH - margin * 2;
  const scale = Math.min(1, contentW / size.w, contentH / size.h);
  const w = size.w * scale;
  const h = size.h * scale;
  const cols = Math.max(1, Math.floor((contentW + GUTTER) / (w + GUTTER)));
  const rows = Math.max(1, Math.floor((contentH + GUTTER) / (h + GUTTER)));
  const perPage = Math.max(1, cols * rows);
  const pageCount = Math.max(1, Math.ceil(faces.length / perPage));
  const gridW = cols * w + (cols - 1) * GUTTER;
  const gridH = rows * h + (rows - 1) * GUTTER;
  const originX = (pageW - gridW) / 2;
  const originY = (pageH - gridH) / 2;

  const position = (slot: number): CardRect => {
    const column = slot % cols;
    const row = Math.floor(slot / cols);
    return { x: originX + column * (w + GUTTER), y: originY + row * (h + GUTTER), w, h };
  };

  const frontPages: CardSheet[] = [];
  const backPages: CardSheet[] = [];

  for (let page = 0; page < pageCount; page += 1) {
    const slice = faces.slice(page * perPage, page * perPage + perPage);
    const ops: CardOp[] = [];
    const cards: CardRect[] = [];
    slice.forEach((face, slot) => {
      const rect = position(slot);
      cards.push(rect);
      ops.push(...cardOps(face, rect, design, scale));
      if (wantCuts) cutMarks(rect, ops);
    });
    if (wantFooter) sheetFooter(design, pageW, pageH, margin, page + 1, pageCount, ops);
    frontPages.push({ kind: "fronts", pageW, pageH, margin, cards, ops, pageNumber: page + 1, pageCount });
  }

  if (includeBacks) {
    for (let page = 0; page < pageCount; page += 1) {
      const slice = faces.slice(page * perPage, page * perPage + perPage);
      const ops: CardOp[] = [];
      const cards: CardRect[] = [];
      slice.forEach((face, slot) => {
        // Mirrored left-to-right so the back lines up when the sheet is flipped.
        const column = cols - 1 - (slot % cols);
        const row = Math.floor(slot / cols);
        const rect = { x: originX + column * (w + GUTTER), y: originY + row * (h + GUTTER), w, h };
        cards.push(rect);
        const back = backs?.[page * perPage + slot];
        if (back) ops.push(...cardOps(back, rect, design, scale));
        else drawCardBack(face.style === "playing" ? "playing" : face.style === "memory" ? "memory" : "generic", face, rect, design, ops, scale);
        if (wantCuts) cutMarks(rect, ops);
      });
      if (wantFooter) {
        sheetFooter(
          design,
          pageW,
          pageH,
          margin,
          page + 1,
          pageCount,
          ops,
          page === 0 ? "Print the fronts, flip the sheets, then print these backs." : undefined
        );
      }
      backPages.push({ kind: "backs", pageW, pageH, margin, cards, ops, pageNumber: page + 1, pageCount });
    }
  }

  return { fronts: frontPages, backs: backPages, perPage, cardW: w, cardH: h };
}

/** Single-card preview for the studio’s “this card” view. */
export function buildCardPreview(face: CardFace, cardSize: CardSizeId, design: DesignSpec): CardSheet {
  const size = CARD_SIZES[cardSize];
  const rect = { x: 0.25, y: 0.25, w: size.w, h: size.h };
  const ops = cardOps(face, rect, design, 1);
  return { kind: "fronts", pageW: size.w + 0.5, pageH: size.h + 0.5, margin: 0.25, cards: [rect], ops, pageNumber: 1, pageCount: 1 };
}

