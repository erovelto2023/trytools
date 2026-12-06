import type { DesignSpec } from "../../word-search/types";
import type { BoardSheet, BoardToolConfig } from "../types";
import { boardPage, finishBoardPages } from "../layout";

const VARIANTS = {
  ttt: { label: "Tic-tac-toe · 3×3", size: 3 },
  grid5: { label: "Strategy grid · 5×5", size: 5 },
  chess: { label: "Chess / checkers · 8×8", size: 8 },
} as const;

export const classicBoard: BoardToolConfig = {
  slug: "classic-board-maker",
  tagline: "Tic-tac-toe, strategy grids and chessboards, ready to print.",
  instructions: "Choose the classic board you need. Turn on shaded squares for checkers or chess, or leave the grid plain for tic-tac-toe and pen-and-paper strategy games.",
  fields: [
    { key: "text", label: "Rules line", placeholder: "Three in a row wins. X moves first.", rows: 2 },
    { key: "option", label: "Board", options: Object.entries(VARIANTS).map(([value, item]) => ({ value, label: item.label })) },
    { key: "flag", label: "Shade alternating squares", hint: "For chess and checkers." },
  ],
  defaults: {
    title: "Tic-tac-toe",
    subtitle: "X moves first",
    text: "Take turns marking a square. The first player with three in a row wins.",
    option: "ttt",
    flag: false,
  },
  examples: [
    { label: "Tic-tac-toe", spec: { title: "Tic-tac-toe", subtitle: "X moves first", option: "ttt", flag: false } },
    { label: "Chessboard", spec: { title: "The royal board", subtitle: "Chess & checkers", option: "chess", flag: true, text: "White moves first. Shaded squares are dark squares." } },
    { label: "Strategy grid", spec: { title: "Five by five", subtitle: "Line up four", option: "grid5", flag: false, text: "Place one marker per turn. Four in a row wins." } },
  ],
  build(spec, design: DesignSpec) {
    const variant = VARIANTS[(spec.option as keyof typeof VARIANTS) ?? "ttt"] ?? VARIANTS.ttt;
    const { page, content } = boardPage(design, {
      title: spec.title || "Classic board",
      subtitle: spec.subtitle,
      rules: spec.text,
      eyebrow: variant.label,
    });
    const size = Math.min(content.w * 0.88, content.h * 0.92);
    const x = content.x + (content.w - size) / 2;
    const y = content.y + (content.h - size) / 2;
    const cell = size / variant.size;
    const n = variant.size;

    page.ops.push({ kind: "rect", x, y, w: size, h: size, fill: "white", stroke: "ink", width: 0.012 });
    for (let row = 0; row < n; row += 1) {
      for (let col = 0; col < n; col += 1) {
        if (spec.flag && (row + col) % 2 === 1) {
          page.ops.push({ kind: "rect", x: x + col * cell, y: y + row * cell, w: cell, h: cell, fill: "soft" });
        }
      }
    }
    const lineWidth = n === 3 ? 0.018 : n === 5 ? 0.011 : 0.006;
    for (let index = 0; index <= n; index += 1) {
      page.ops.push({ kind: "line", x1: x, y1: y + index * cell, x2: x + size, y2: y + index * cell, tone: "ink", width: lineWidth });
      page.ops.push({ kind: "line", x1: x + index * cell, y1: y, x2: x + index * cell, y2: y + size, tone: "ink", width: lineWidth });
    }
    page.ops.push({ kind: "rect", x, y, w: size, h: size, fill: "none", stroke: "ink", width: lineWidth * 1.6 });

    if (n === 3) {
      const inset = cell * 0.28;
      page.ops.push({ kind: "line", x1: x + inset, y1: y + inset, x2: x + cell - inset, y2: y + cell - inset, tone: "line", width: 0.012 });
      page.ops.push({ kind: "line", x1: x + cell - inset, y1: y + inset, x2: x + inset, y2: y + cell - inset, tone: "line", width: 0.012 });
      page.ops.push({ kind: "circle", cx: x + size - cell / 2, cy: y + size - cell / 2, r: cell * 0.22, fill: "none", stroke: "line", width: 0.012 });
    }

    const legend = n === 3 ? "X  ·  O" : n === 8 ? "Light squares  ·  Dark squares" : `${n} × ${n} play area`;
    page.ops.push({ kind: "text", x: x + size / 2, y: y + size + 0.16, text: legend, size: 0.075, align: "center", tone: "soft", bold: n === 3 });
    return {
      sheets: finishBoardPages([page], design),
      stats: [
        { label: "Grid", value: `${n} × ${n}` },
        { label: "Squares", value: n * n },
        { label: "Pages", value: 1 },
      ],
    } satisfies { sheets: BoardSheet[]; stats: { label: string; value: string | number }[] };
  },
};
