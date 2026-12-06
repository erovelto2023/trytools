import type { DesignSpec } from "../../word-search/types";
import type { BoardSheet, BoardToolConfig } from "../types";
import { boardPage, finishBoardPages, fitParagraph, parseLines, splitLine, type Rect } from "../layout";

export const adventureBoard: BoardToolConfig = {
  slug: "adventure-map-board-maker",
  tagline: "A connected adventure map of locations, clues and missions.",
  instructions: "List each location as “place | clue or mission”. The board draws a route through them in order, with numbered stops and a start and finish. Use the loop option to make the journey circular.",
  fields: [
    { key: "lines", label: "Locations", placeholder: "Harbour gate | Find the ferryman\nOld lighthouse | Search the lamp room\n…", hint: "One per line: place | clue. The order becomes the route.", rows: 9 },
    { key: "text", label: "Rules line", placeholder: "Travel one path per turn. Read the clue when you arrive.", rows: 2 },
    { key: "option", label: "Route", options: [{ value: "journey", label: "Start to finish" }, { value: "loop", label: "Circular route" }] },
    { key: "flag", label: "Show stop numbers" },
  ],
  defaults: {
    title: "The lantern expedition",
    subtitle: "Follow the clues across the island",
    lines: "Harbour gate | Find the ferryman's note\nSalt marsh | Count the lanterns\nOld lighthouse | Search the lamp room\nSmuggler's cave | Decode the map\nCliff path | Choose the safer route\nRuined chapel | Ring the bell twice\nMoonlit beach | Dig below the driftwood\nSignal tower | Send the final message",
    text: "Travel one path per turn. When you arrive, read the clue aloud and complete its task before moving on.",
    option: "journey",
    flag: true,
  },
  examples: [
    { label: "Island clues", spec: { title: "The lantern expedition" } },
    { label: "Spy trail", spec: { title: "Operation Nightfall", subtitle: "A trail of dead drops", lines: "Station clock | Pick up the first packet\nTheatre | Find the ticket stub\nNight market | Follow the red lantern\nOld hotel | Open room 14\nRiver bridge | Make the exchange\nRadio tower | Send the signal", text: "Move one stop per turn. Read each clue and complete it before continuing.", option: "journey", flag: true } },
    { label: "Party circuit", spec: { title: "The party trail", subtitle: "Six stops, one loop", lines: "Welcome table | Draw a dare\nSnack station | Guess the flavour\nPhoto booth | Strike a pose\nDance floor | Learn the step\nGift nook | Pick a prize\nFinale | Make a toast", option: "loop", flag: true, text: "Move clockwise. Complete the stop's challenge before moving on." } },
  ],
  build(spec, design: DesignSpec) {
    const stops = parseLines(spec.lines, 12).map((line) => {
      const [name, clue] = splitLine(line, 2);
      return { name, clue };
    });
    const count = Math.min(stops.length, 12);
    const visible = stops.slice(0, count);
    const columns = count <= 4 ? 2 : count <= 6 ? 3 : count <= 9 ? 3 : 4;
    const rows = Math.max(1, Math.ceil(count / columns));

    const { page, content } = boardPage(design, {
      title: spec.title || "Adventure map",
      subtitle: spec.subtitle,
      rules: spec.text,
      eyebrow: `${count} ${count === 1 ? "stop" : "stops"}`,
    });

    if (count < 2) {
      const message = fitParagraph("Add at least two locations, one per line, to draw the route.", content.w * 0.8, content.h * 0.35, 0.11, 0.06, design, {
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
        text: "place | clue",
        size: 0.06,
        align: "center",
        tone: "line",
      });
      return {
        sheets: finishBoardPages([page], design),
        stats: [{ label: "Stops", value: 0 }],
        warning: "Add at least two locations, one per line: place | clue.",
      } satisfies { sheets: BoardSheet[]; stats: { label: string; value: string | number }[]; warning?: string };
    }
    const cellW = content.w / columns;
    const cellH = content.h / rows;
          const radius = Math.min(cellW * 0.2, cellH * 0.16, 0.4);
    const positions: { x: number; y: number; rect: Rect }[] = [];

    for (let index = 0; index < count; index += 1) {
      const row = Math.floor(index / columns);
      const inRow = index % columns;
      const col = row % 2 === 0 ? inRow : columns - 1 - inRow;
      const x = content.x + col * cellW + cellW / 2;
      const y = content.y + row * cellH + cellH * 0.31;
      positions.push({ x, y, rect: { x: content.x + col * cellW, y: content.y + row * cellH, w: cellW, h: cellH } });
    }

    for (let index = 1; index < positions.length; index += 1) {
      const previous = positions[index - 1];
      const current = positions[index];
      page.ops.push({
        kind: "line",
        x1: previous.x,
        y1: previous.y,
        x2: current.x,
        y2: current.y,
        tone: "line",
        width: 0.018,
        dash: [0.04, 0.03],
      });
    }
    if (spec.option === "loop" && positions.length > 2) {
      const last = positions[positions.length - 1];
      page.ops.push({ kind: "line", x1: last.x, y1: last.y, x2: positions[0].x, y2: positions[0].y, tone: "line", width: 0.018, dash: [0.04, 0.03] });
    }

    positions.forEach((position, index) => {
      const isStart = index === 0;
      const isFinish = index === count - 1 && spec.option !== "loop";
      const stop = visible[index];
      page.ops.push({
        kind: "circle",
        cx: position.x,
        cy: position.y,
        r: radius,
        fill: isStart ? "accent" : isFinish ? "ink" : "panel",
        stroke: "ink",
        width: isStart || isFinish ? 0.018 : 0.009,
      });
      if (spec.flag) {
        page.ops.push({
          kind: "text",
          x: position.x,
          y: position.y + radius * 0.28,
          text: String(index + 1),
          size: radius * 0.78,
          align: "center",
          bold: true,
          tone: isStart || isFinish ? "white" : "ink",
        });
      }
      if (isStart) {
        page.ops.push({ kind: "text", x: position.x, y: position.y - radius - 0.07, text: "START", size: 0.06, align: "center", bold: true, tone: "accent" });
      }
      if (isFinish) {
        page.ops.push({ kind: "text", x: position.x, y: position.y - radius - 0.07, text: "FINISH", size: 0.06, align: "center", bold: true, tone: "accent" });
      }
      const labelRect: Rect = {
        x: position.rect.x + cellW * 0.06,
        y: position.y + radius + 0.08,
        w: cellW * 0.88,
        h: Math.max(0.35, cellH - (position.y - position.rect.y) - radius - 0.12),
      };
      if (stop) {
        page.ops.push({
          kind: "text",
          x: labelRect.x + labelRect.w / 2,
          y: labelRect.y + 0.09,
          text: stop.name,
          size: Math.min(0.088, cellW * 0.13),
          align: "center",
          bold: true,
        });
        if (stop.clue) {
          const nameSize = Math.min(0.088, cellW * 0.13);
          const clueTop = labelRect.y + 0.1 + nameSize * 1.2;
          const clue = fitParagraph(stop.clue, labelRect.w, Math.max(0.15, labelRect.h - (clueTop - labelRect.y)), 0.075, 0.058, design, {
            lineHeight: 1.25,
            maxLines: 3,
          });
          clue.lines.forEach((line, clueIndex) => {
            page.ops.push({
              kind: "text",
              x: labelRect.x + labelRect.w / 2,
              y: clueTop + clue.size * 0.85 + clueIndex * clue.size * 1.25,
              text: line,
              size: clue.size,
              align: "center",
              tone: "soft",
            });
          });
        }
      }
    });

    return {
      sheets: finishBoardPages([page], design),
      stats: [
        { label: "Stops", value: count },
        { label: "Route", value: spec.option === "loop" ? "Loop" : "Journey" },
        { label: "Pages", value: 1 },
      ],
    } satisfies { sheets: BoardSheet[]; stats: { label: string; value: string | number }[] };
  },
};
