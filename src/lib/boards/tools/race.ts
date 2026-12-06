import type { DesignSpec } from "../../word-search/types";
import type { BoardSheet, BoardToolConfig } from "../types";
import { boardPage, cellText, clamp, finishBoardPages, fitLabel, parseLines, splitLine, type Rect } from "../layout";

export const raceBoard: BoardToolConfig = {
  slug: "race-track-board-maker",
  tagline: "A winding race track with numbered spaces and events.",
  instructions: "Set how many spaces the race has, then list special spaces as “space | event”. Players roll, move along the track and follow the event they land on.",
  fields: [
    { key: "lines", label: "Special spaces", placeholder: "4 | Shortcut: move ahead 2\n9 | Flat tyre: miss a turn\n…", hint: "One per line: space number | what happens.", rows: 8 },
    { key: "text", label: "Rules line", placeholder: "Roll the die, move, follow the event. First to the flag wins.", rows: 2 },
    { key: "number", label: "Spaces", min: 12, max: 48, hint: "20–30 makes a lively family race." },
    { key: "option", label: "Track shape", options: [{ value: "serpentine", label: "Serpentine" }, { value: "loop", label: "Loop back to start" }] },
    { key: "flag", label: "Show space numbers" },
  ],
  landscape: true,
  defaults: {
    title: "The great race",
    subtitle: "First to the chequered flag",
    lines: "4 | Shortcut — move ahead 2\n8 | Flat tyre — miss a turn\n13 | Turbo — roll again\n17 | Oil slick — slide back 3\n22 | Water stop — miss a turn\n27 | Final sprint — move ahead 2",
    text: "Roll the die and move that many spaces. Follow the event on the space you land on. First to the finish wins.",
    number: 30,
    option: "serpentine",
    flag: true,
  },
  examples: [
    { label: "Family race", spec: { title: "The great race", number: 30 } },
    { label: "Space rally", spec: { title: "Space rally", subtitle: "Around the moon and back", number: 36, lines: "5 | Asteroid belt — back 2\n11 | Fuel boost — ahead 3\n18 | Gravity sling — roll again\n24 | Meteor shower — miss a turn\n31 | Wormhole — jump to 34", text: "Roll and move. Follow the space event. First to 36 wins the rally." } },
    { label: "Quick sprint", spec: { title: "Quick sprint", subtitle: "First to 20", number: 20, lines: "3 | Burst of speed — ahead 1\n7 | Stumble — back 1\n12 | Second wind — roll again\n16 | Photo finish — ahead 2", text: "Roll the die and move. First to the flag wins." } },
  ],
  build(spec, design: DesignSpec) {
    const total = clamp(Math.round(spec.number) || 30, 12, 48);
    const specials = new Map<number, string>();
    parseLines(spec.lines, 50).forEach((line) => {
      const [index, label] = splitLine(line, 2);
      const value = Number.parseInt(index, 10);
      if (Number.isFinite(value) && value >= 1 && value <= total && label) specials.set(value, label);
    });

    const { page, content } = boardPage(design, {
      title: spec.title || "The great race",
      subtitle: spec.subtitle,
      rules: spec.text,
      eyebrow: `${total} spaces`,
    });
    const landscape = page.pageW > page.pageH;
    const columns = landscape ? 7 : 5;
    const rows = Math.ceil(total / columns);
    const gap = 0.1;
    const cellW = (content.w - gap * (columns - 1)) / columns;
    const cellH = Math.min((content.h - gap * (rows - 1)) / rows, cellW * 0.92);
    const boardH = cellH * rows + gap * (rows - 1);
    const top = content.y + (content.h - boardH) / 2;
    const positions: { rect: Rect; centre: { x: number; y: number } }[] = [];

    for (let index = 0; index < total; index += 1) {
      const row = Math.floor(index / columns);
      const positionInRow = index % columns;
      const fromLeft = row % 2 === 0;
      const col = fromLeft ? positionInRow : columns - 1 - positionInRow;
      const x = content.x + col * (cellW + gap);
      const y = top + row * (cellH + gap);
      positions.push({ rect: { x, y, w: cellW, h: cellH }, centre: { x: x + cellW / 2, y: y + cellH / 2 } });
    }

    for (let index = 1; index < positions.length; index += 1) {
      const previous = positions[index - 1].centre;
      const current = positions[index].centre;
      page.ops.push({ kind: "line", x1: previous.x, y1: previous.y, x2: current.x, y2: current.y, tone: "line", width: 0.03 });
    }
    if (spec.option === "loop" && positions.length > 1) {
      const last = positions[positions.length - 1].centre;
      const first = positions[0].centre;
      page.ops.push({ kind: "line", x1: last.x, y1: last.y, x2: first.x, y2: first.y, tone: "accent", width: 0.03, dash: [0.05, 0.04] });
    }

    positions.forEach((position, index) => {
      const number = index + 1;
      const isStart = number === 1;
      const isFinish = number === total;
      const special = specials.get(number);
      page.ops.push({
        kind: "rect",
        x: position.rect.x,
        y: position.rect.y,
        w: position.rect.w,
        h: position.rect.h,
        fill: isFinish ? "accent" : isStart ? "panel" : "white",
        stroke: isStart || isFinish || special ? "accent" : "ink",
        width: isStart || isFinish ? 0.02 : 0.008,
        rx: 0.08,
      });
      if (spec.flag) {
        page.ops.push({
          kind: "text",
          x: position.rect.x + 0.04,
          y: position.rect.y + 0.085,
          text: String(number),
          size: Math.min(0.065, cellW * 0.22),
          tone: isFinish ? "white" : "soft",
        });
      }
      if (isStart || isFinish) {
        page.ops.push({
          kind: "text",
          x: position.rect.x + position.rect.w / 2,
          y: position.rect.y + position.rect.h * 0.54,
          text: isStart ? "START" : "FINISH",
          size: fitLabel(isStart ? "START" : "FINISH", position.rect.w * 0.8, Math.min(0.085, cellW * 0.28), 0.04, design).size,
          align: "center",
          bold: true,
          tone: isFinish ? "white" : "ink",
        });
        if (isStart) {
          page.ops.push({ kind: "text", x: position.rect.x + position.rect.w / 2, y: position.rect.y + position.rect.h * 0.78, text: "go!", size: 0.055, align: "center", tone: "soft", italic: true });
        }
        return;
      }
      if (special) {
        cellText(page.ops, special, { ...position.rect, y: position.rect.y + 0.08, h: position.rect.h - 0.1 }, design, { max: Math.min(0.09, cellH * 0.24), min: 0.05, tone: "ink", pad: 0.035 });
      }
    });

    const specialCount = specials.size;
    page.ops.push({ kind: "text", x: content.x, y: top + boardH + 0.15, text: `${specialCount} event${specialCount === 1 ? "" : "s"}  ·  ${total} spaces`, size: 0.065, tone: "soft" });
    page.ops.push({ kind: "text", x: content.x + content.w, y: top + boardH + 0.15, text: spec.option === "loop" ? "Loop track" : "Serpentine track", size: 0.065, align: "right", tone: "soft" });

    return {
      sheets: finishBoardPages([page], design),
      stats: [
        { label: "Spaces", value: total },
        { label: "Events", value: specialCount },
        { label: "Rows", value: rows },
      ],
    } satisfies { sheets: BoardSheet[]; stats: { label: string; value: string | number }[] };
  },
};
