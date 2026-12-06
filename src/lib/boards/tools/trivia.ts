import type { DesignSpec } from "../../word-search/types";
import type { BoardSheet, BoardToolConfig } from "../types";
import { boardPage, cellText, finishBoardPages, fitParagraph, parseLines } from "../layout";

const POINT_SETS: Record<string, number[]> = {
  hundreds: [100, 200, 300, 400, 500],
  simple: [1, 2, 3, 4, 5],
  pub: [10, 20, 30, 40, 50],
};

export const triviaBoard: BoardToolConfig = {
  slug: "trivia-board-maker",
  tagline: "A category-and-points trivia board for quiz night.",
  instructions: "One category per line. The board becomes a quiz table with five questions per category, worth increasing points. Print it for the table, or use it as a score-and-question planner.",
  fields: [
    { key: "lines", label: "Categories", placeholder: "History\nScience\nMovies\nMusic\nFood\nWildcard", hint: "Up to six categories, one per line.", rows: 7 },
    { key: "text", label: "Rules line", placeholder: "Pick a category and a point value. Answer correctly to keep the points.", rows: 2 },
    { key: "option", label: "Point values", options: [{ value: "hundreds", label: "100 – 500" }, { value: "simple", label: "1 – 5" }, { value: "pub", label: "10 – 50" }] },
    { key: "flag", label: "Add a final-challenge row" },
  ],
  landscape: true,
  defaults: {
    title: "Quiz night",
    subtitle: "Six categories · five questions each",
    lines: "History\nScience\nMovies\nMusic\nFood & drink\nWildcard",
    text: "Pick a category and a point value. Answer correctly to bank the points. Highest score after the final challenge wins.",
    option: "hundreds",
    flag: true,
  },
  examples: [
    { label: "Quiz night", spec: { title: "Quiz night" } },
    { label: "Family quiz", spec: { title: "Family quiz", subtitle: "Easy points for everyone", lines: "Animals\nSpace\nBooks\nCartoons\nSports", option: "simple", text: "Youngest player picks first. Answer correctly to bank the points.", flag: false } },
    { label: "Pub quiz", spec: { title: "The Friday pub quiz", subtitle: "No phones, no mercy", lines: "History\nGeography\nScience\nFilm\nMusic\nSport", option: "pub", flag: true, text: "Teams of up to six. Pick a category and point value; a wrong answer loses the points." } },
  ],
  build(spec, design: DesignSpec) {
    const categories = parseLines(spec.lines, 6);
    const values = POINT_SETS[spec.option] ?? POINT_SETS.hundreds;
    const columns = Math.max(1, categories.length);

    const { page, content } = boardPage(design, {
      title: spec.title || "Quiz night",
      subtitle: spec.subtitle,
      rules: spec.text,
      eyebrow: "Trivia board",
    });

    if (!categories.length) {
      const message = fitParagraph("Add at least one category, one per line, to build the quiz board.", content.w * 0.8, content.h * 0.35, 0.11, 0.06, design, {
        lineHeight: 1.35,
        maxLines: 3,
      });
      message.lines.forEach((line, index) => {
        page.ops.push({
          kind: "text",
          x: content.x + content.w / 2,
          y: content.y + content.h * 0.36 + index * message.size * 1.35,
          text: line,
          size: message.size,
          align: "center",
          tone: "soft",
        });
      });
      page.ops.push({
        kind: "text",
        x: content.x + content.w / 2,
        y: content.y + content.h * 0.36 + message.lines.length * message.size * 1.35 + 0.12,
        text: "One category per line",
        size: 0.06,
        align: "center",
        tone: "line",
      });
      return {
        sheets: finishBoardPages([page], design),
        stats: [
          { label: "Categories", value: 0 },
          { label: "Questions", value: 0 },
        ],
        warning: "Add at least one category, one per line.",
      } satisfies { sheets: BoardSheet[]; stats: { label: string; value: string | number }[]; warning?: string };
    }

    const headerH = Math.min(content.h * 0.13, 0.62);
    const challengeH = spec.flag ? Math.min(content.h * 0.16, 0.85) : 0;
    const boardH = content.h - challengeH - (challengeH ? 0.18 : 0);
    const rowH = Math.min((boardH - headerH) / values.length, 0.95);
    const top = content.y + Math.max(0, (boardH - (headerH + rowH * values.length)) / 2);
    const colW = content.w / columns;

    page.ops.push({ kind: "rect", x: content.x, y: top, w: content.w, h: headerH + rowH * values.length, fill: "white", stroke: "ink", width: 0.01 });

    categories.forEach((category, col) => {
      const x = content.x + col * colW;
      page.ops.push({ kind: "rect", x, y: top, w: colW, h: headerH, fill: "accent", stroke: "ink", width: 0.008 });
      cellText(page.ops, category, { x, y: top, w: colW, h: headerH }, design, { max: Math.min(0.12, headerH * 0.3), min: 0.045, bold: true, tone: "white", pad: 0.05 });
    });

    values.forEach((value, row) => {
      categories.forEach((_, col) => {
        const x = content.x + col * colW;
        const y = top + headerH + row * rowH;
        page.ops.push({ kind: "rect", x, y, w: colW, h: rowH, fill: row % 2 === 0 ? "panel" : "white", stroke: "ink", width: 0.006 });
        page.ops.push({
          kind: "text",
          x: x + colW / 2,
          y: y + rowH / 2 + Math.min(0.14, rowH * 0.25),
          text: String(value),
          size: Math.min(0.18, rowH * 0.34),
          align: "center",
          bold: true,
          tone: "accent",
        });
      });
    });

    for (let col = 0; col <= columns; col += 1) {
      const x = content.x + col * colW;
      page.ops.push({ kind: "line", x1: x, y1: top, x2: x, y2: top + headerH + rowH * values.length, tone: "ink", width: 0.008 });
    }
    page.ops.push({ kind: "line", x1: content.x, y1: top + headerH, x2: content.x + content.w, y2: top + headerH, tone: "ink", width: 0.014 });
    page.ops.push({ kind: "rect", x: content.x, y: top, w: content.w, h: headerH + rowH * values.length, fill: "none", stroke: "ink", width: 0.014 });

    if (spec.flag) {
      const y = top + headerH + rowH * values.length + 0.18;
      page.ops.push({ kind: "rect", x: content.x, y, w: content.w, h: challengeH, fill: "panel", stroke: "accent", width: 0.014, rx: 0.1 });
      page.ops.push({ kind: "text", x: content.x + content.w / 2, y: y + challengeH * 0.42, text: "FINAL CHALLENGE", size: Math.min(0.12, challengeH * 0.24), align: "center", bold: true, tone: "accent" });
      page.ops.push({ kind: "text", x: content.x + content.w / 2, y: y + challengeH * 0.72, text: "Wager your points on one last question.", size: Math.min(0.075, challengeH * 0.16), align: "center", tone: "soft" });
    }

    return {
      sheets: finishBoardPages([page], design),
      stats: [
        { label: "Categories", value: categories.length },
        { label: "Questions", value: categories.length * values.length },
        { label: "Top value", value: values[values.length - 1] },
      ],
    } satisfies { sheets: BoardSheet[]; stats: { label: string; value: string | number }[] };
  },
};
