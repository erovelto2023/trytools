import type { DesignSpec } from "../../word-search/types";
import type { BoardSheet, BoardToolConfig } from "../types";
import { boardPage, clamp, finishBoardPages, gridCell, parseLines, splitLine, type Rect } from "../layout";

type Jump = { from: number; to: number };

function numberAt(row: number, col: number, size: number) {
  const fromBottom = size - 1 - row;
  const ascending = fromBottom % 2 === 0;
  const offset = ascending ? col : size - 1 - col;
  return fromBottom * size + offset + 1;
}

function numberCell(number: number, size: number): { row: number; col: number } {
  const fromBottom = Math.floor((number - 1) / size);
  const offset = (number - 1) % size;
  const ascending = fromBottom % 2 === 0;
  return { row: size - 1 - fromBottom, col: ascending ? offset : size - 1 - offset };
}

function snakePath(from: Rect, to: Rect, points = 32): [number, number][] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy) || 1;
  const px = -dy / distance;
  const py = dx / distance;
  const amplitude = Math.min(from.w, from.h) * 0.16;
  return Array.from({ length: points + 1 }, (_, index) => {
    const t = index / points;
    const wobble = Math.sin(t * Math.PI * 5) * amplitude * Math.sin(Math.PI * t);
    return [from.x + dx * t + px * wobble, from.y + dy * t + py * wobble] as [number, number];
  });
}

export const snakesBoard: BoardToolConfig = {
  slug: "snakes-ladders-board-maker",
  tagline: "A numbered snakes-and-ladders board with your own jumps.",
  instructions: "Set the grid size, then list jumps as “from | to” — a higher number is a ladder, a lower number is a snake. The start is square 1 and the finish is the last square.",
  fields: [
    { key: "lines", label: "Snakes & ladders", placeholder: "4 | 14\n9 | 31\n17 | 7\n…", hint: "One jump per line: from | to. Higher climbs, lower slides.", rows: 8 },
    { key: "text", label: "Rules line", placeholder: "Roll the die. Climb ladders, slide down snakes.", rows: 2 },
    { key: "number", label: "Squares per side", min: 6, max: 12, hint: "10 makes a classic 100-square board." },
    { key: "flag", label: "Show square numbers" },
  ],
  defaults: {
    title: "Snakes & ladders",
    subtitle: "Climb high, slide low",
    lines: "4 | 14\n9 | 31\n17 | 7\n21 | 42\n28 | 84\n37 | 59\n51 | 67\n62 | 19\n64 | 60\n71 | 91\n87 | 24\n93 | 73\n95 | 75\n98 | 79",
    text: "Roll the die and move that many squares. Ladders climb up, snakes slide down. Reach the final square to win.",
    number: 10,
    flag: true,
  },
  examples: [
    { label: "Classic 100", spec: { number: 10, title: "Snakes & ladders" } },
    { label: "Short game", spec: { title: "The quick climb", subtitle: "First to 36", number: 6, lines: "3 | 11\n5 | 2\n8 | 14\n13 | 4\n17 | 22\n20 | 7\n27 | 33\n31 | 19\n34 | 25", text: "Roll and move. First to square 36 wins." } },
  ],
  build(spec, design: DesignSpec) {
    const size = clamp(Math.round(spec.number) || 10, 6, 12);
    const total = size * size;
    const jumps = parseLines(spec.lines, 40)
      .map((line) => {
        const [from, to] = splitLine(line, 2).map((value) => Number.parseInt(value, 10));
        return { from, to };
      })
      .filter((jump) => Number.isFinite(jump.from) && Number.isFinite(jump.to) && jump.from >= 2 && jump.from <= total && jump.to >= 1 && jump.to <= total && jump.from !== jump.to);
    const warning = jumps.length === 0 && parseLines(spec.lines).length > 0 ? "No valid jumps found. Use “from | to” with numbers inside the board." : undefined;

    const { page, content } = boardPage(design, {
      title: spec.title || "Snakes & ladders",
      subtitle: spec.subtitle,
      rules: spec.text,
      eyebrow: `${total} squares`,
    });
    const boardSize = Math.min(content.w * 0.9, content.h * 0.88);
    const rect: Rect = { x: content.x + (content.w - boardSize) / 2, y: content.y + (content.h - boardSize) / 2, w: boardSize, h: boardSize };
    const cellW = boardSize / size;

    page.ops.push({ kind: "rect", x: rect.x, y: rect.y, w: rect.w, h: rect.h, fill: "white", stroke: "ink", width: 0.012 });
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        const cell = gridCell(rect, size, size, row, col);
        const value = numberAt(row, col, size);
        if (value === 1) page.ops.push({ kind: "rect", x: cell.x, y: cell.y, w: cell.w, h: cell.h, fill: "panel" });
        else if (value === total) page.ops.push({ kind: "rect", x: cell.x, y: cell.y, w: cell.w, h: cell.h, fill: "soft" });
        else if ((row + col) % 2 === 1) page.ops.push({ kind: "rect", x: cell.x, y: cell.y, w: cell.w, h: cell.h, fill: "panel" });
      }
    }

    jumps.forEach((jump) => {
      const fromIndex = numberCell(jump.from, size);
      const toIndex = numberCell(jump.to, size);
      const from = gridCell(rect, size, size, fromIndex.row, fromIndex.col);
      const to = gridCell(rect, size, size, toIndex.row, toIndex.col);
      const start = { x: from.x + from.w / 2, y: from.y + from.h / 2, w: from.w, h: from.h };
      const end = { x: to.x + to.w / 2, y: to.y + to.h / 2, w: to.w, h: to.h };
      if (jump.to > jump.from) {
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const length = Math.hypot(dx, dy) || 1;
        const ox = (-dy / length) * cellW * 0.15;
        const oy = (dx / length) * cellW * 0.15;
        page.ops.push({ kind: "line", x1: start.x + ox, y1: start.y + oy, x2: end.x + ox, y2: end.y + oy, tone: "accent", width: 0.028 });
        page.ops.push({ kind: "line", x1: start.x - ox, y1: start.y - oy, x2: end.x - ox, y2: end.y - oy, tone: "accent", width: 0.028 });
        const rungs = Math.max(3, Math.min(12, Math.round(length / cellW)));
        for (let index = 1; index < rungs; index += 1) {
          const t = index / rungs;
          const cx = start.x + dx * t;
          const cy = start.y + dy * t;
          page.ops.push({ kind: "line", x1: cx + ox, y1: cy + oy, x2: cx - ox, y2: cy - oy, tone: "accent", width: 0.012 });
        }
      } else {
        const path = snakePath(start, end);
        path.slice(1).forEach((point, index) => {
          page.ops.push({ kind: "line", x1: path[index][0], y1: path[index][1], x2: point[0], y2: point[1], tone: "soft", width: 0.038 });
        });
        page.ops.push({ kind: "circle", cx: path[path.length - 1][0], cy: path[path.length - 1][1], r: 0.045, fill: "accent" });
      }
    });

    for (let row = 0; row <= size; row += 1) {
      page.ops.push({ kind: "line", x1: rect.x, y1: rect.y + (rect.h * row) / size, x2: rect.x + rect.w, y2: rect.y + (rect.h * row) / size, tone: "ink", width: 0.007 });
    }
    for (let col = 0; col <= size; col += 1) {
      page.ops.push({ kind: "line", x1: rect.x + (rect.w * col) / size, y1: rect.y, x2: rect.x + (rect.w * col) / size, y2: rect.y + rect.h, tone: "ink", width: 0.007 });
    }
    page.ops.push({ kind: "rect", x: rect.x, y: rect.y, w: rect.w, h: rect.h, fill: "none", stroke: "ink", width: 0.016 });

    if (spec.flag) {
      for (let value = 1; value <= total; value += 1) {
        const position = numberCell(value, size);
        const cell = gridCell(rect, size, size, position.row, position.col);
        page.ops.push({ kind: "text", x: cell.x + 0.035, y: cell.y + 0.08, text: String(value), size: Math.min(0.085, cellW * 0.3), tone: value === 1 || value === total ? "accent" : "ink", bold: value === 1 || value === total });
      }
    }
    const ladders = jumps.filter((jump) => jump.to > jump.from).length;
    const snakes = jumps.length - ladders;
    page.ops.push({ kind: "text", x: rect.x, y: rect.y + rect.h + 0.12, text: `START 1  ·  FINISH ${total}`, size: 0.065, bold: true, tone: "accent" });
    page.ops.push({ kind: "text", x: rect.x + rect.w, y: rect.y + rect.h + 0.12, text: `${ladders} ladders  ·  ${snakes} snakes`, size: 0.065, align: "right", tone: "soft" });

    return {
      sheets: finishBoardPages([page], design),
      stats: [
        { label: "Squares", value: total },
        { label: "Ladders", value: ladders },
        { label: "Snakes", value: snakes },
      ],
      warning,
    } satisfies { sheets: BoardSheet[]; stats: { label: string; value: string | number }[]; warning?: string };
  },
};
