import type { DesignSpec } from "../../word-search/types";
import type { BoardSheet, BoardToolConfig } from "../types";
import { boardPage, clamp, finishBoardPages, fitParagraph, markerStar, parseLines, splitLine, type Rect } from "../layout";

export const habitBoard: BoardToolConfig = {
  slug: "habit-tracker-board-maker",
  tagline: "A printable day-by-day challenge board with milestones.",
  instructions: "Choose the number of days and list milestones as “day | reward”. Each day gets a mark box, so the printed board doubles as a habit tracker. The goal line is printed above the tracker.",
  fields: [
    { key: "text", label: "Goal", placeholder: "Move for 20 minutes every day.", rows: 2 },
    { key: "lines", label: "Milestones", placeholder: "7 | Movie night\n14 | New book\n21 | Day out\n30 | Big reward", hint: "One per line: day | reward.", rows: 6 },
    { key: "number", label: "Days", min: 7, max: 31, hint: "30 days fills a month." },
    { key: "option", label: "Mark boxes", options: [{ value: "circles", label: "Circles" }, { value: "squares", label: "Squares" }] },
  ],
  defaults: {
    title: "30-day movement challenge",
    subtitle: "One mark a day · build the streak",
    text: "Move for at least 20 minutes every day. Mark the day when you finish. Miss a day, restart the streak — do not restart the month.",
    lines: "7 | Movie night\n14 | New book\n21 | Day out\n30 | Big reward",
    number: 30,
    option: "circles",
  },
  examples: [
    { label: "Movement", spec: { title: "30-day movement challenge", number: 30 } },
    { label: "Reading", spec: { title: "The reading streak", subtitle: "Twenty minutes a day", text: "Read for 20 minutes every day. Mark each finished day and keep the streak alive.", lines: "5 | Buy a bookmark\n10 | Visit the library\n20 | Finish a whole book", number: 21, option: "squares" } },
    { label: "Kindness", spec: { title: "21 days of kindness", subtitle: "Small acts, every day", text: "Do one small kind thing each day. Write it in the box, then mark the day.", lines: "7 | Tell someone why they matter\n14 | Volunteer an hour\n21 | Plan a kindness week", number: 21, option: "circles" } },
  ],
  build(spec, design: DesignSpec) {
    const days = clamp(Math.round(spec.number) || 30, 7, 31);
    const milestones = new Map<number, string>();
    parseLines(spec.lines, 20).forEach((line) => {
      const [day, reward] = splitLine(line, 2);
      const value = Number.parseInt(day, 10);
      if (Number.isFinite(value) && value >= 1 && value <= days && reward) milestones.set(value, reward);
    });

    const { page, content } = boardPage(design, {
      title: spec.title || "Challenge board",
      subtitle: spec.subtitle,
      eyebrow: `${days} days`,
    });

    let top = content.y;
    if (spec.text.trim()) {
      const goal = fitParagraph(spec.text, content.w * 0.9, 0.8, 0.09, 0.055, design, { lineHeight: 1.35, maxLines: 3 });
      const boxH = goal.height + 0.24;
      page.ops.push({ kind: "rect", x: content.x, y: top, w: content.w, h: boxH, fill: "panel", stroke: "line", width: 0.008, rx: 0.08 });
      page.ops.push({ kind: "text", x: content.x + 0.12, y: top + 0.16, text: "GOAL", size: 0.055, bold: true, tone: "accent" });
      goal.lines.forEach((line, index) => {
        page.ops.push({ kind: "text", x: content.x + 0.12, y: top + 0.28 + goal.size * 0.9 + index * goal.size * 1.35, text: line, size: goal.size });
      });
      top += boxH + 0.2;
    }

    const columns = 7;
    const rows = Math.ceil(days / columns);
    const available = content.y + content.h - top - 0.8;
    const gridH = Math.min(available, rows * 1.35);
    const gridW = content.w;
    const cellW = gridW / columns;
    const cellH = gridH / rows;
    const markSize = Math.min(cellW, cellH) * 0.5;

    page.ops.push({ kind: "text", x: content.x, y: top + 0.1, text: "DAY", size: 0.06, bold: true, tone: "soft" });
    page.ops.push({ kind: "text", x: content.x + content.w, y: top + 0.1, text: "MARK IT", size: 0.06, align: "right", bold: true, tone: "soft" });
    const gridTop = top + 0.2;

    for (let day = 1; day <= days; day += 1) {
      const index = day - 1;
      const row = Math.floor(index / columns);
      const col = index % columns;
      const cx = content.x + col * cellW + cellW / 2;
      const cy = gridTop + row * cellH + cellH / 2;
      const milestone = milestones.get(day);
      const isMilestone = Boolean(milestone);
      if (isMilestone) {
        page.ops.push({ kind: "polygon", points: markerStar(cx, cy, markSize * 0.8), fill: "panel", stroke: "accent", width: 0.012 });
      }
      if (spec.option === "squares") {
        page.ops.push({
          kind: "rect",
          x: cx - markSize / 2,
          y: cy - markSize / 2,
          w: markSize,
          h: markSize,
          fill: isMilestone ? "accent" : "white",
          stroke: isMilestone ? "accent" : "ink",
          width: 0.012,
          rx: 0.05,
        });
      } else {
        page.ops.push({
          kind: "circle",
          cx,
          cy,
          r: markSize / 2,
          fill: isMilestone ? "accent" : "white",
          stroke: isMilestone ? "accent" : "ink",
          width: 0.012,
        });
      }
      page.ops.push({
        kind: "text",
        x: cx,
        y: cy + Math.min(0.065, markSize * 0.23),
        text: String(day),
        size: Math.min(0.11, markSize * 0.36),
        align: "center",
        bold: true,
        tone: isMilestone ? "white" : "ink",
      });
    }

    let legendY = gridTop + rows * cellH + 0.14;
    if (milestones.size) {
      page.ops.push({ kind: "text", x: content.x, y: legendY, text: "MILESTONES", size: 0.055, bold: true, tone: "accent" });
      legendY += 0.12;
      const entries = [...milestones.entries()].sort((a, b) => a[0] - b[0]);
      const perRow = 2;
      entries.forEach(([day, reward], index) => {
        const col = index % perRow;
        const row = Math.floor(index / perRow);
        const x = content.x + col * (content.w / perRow);
        const y = legendY + row * 0.14;
        page.ops.push({ kind: "text", x, y, text: `Day ${day}`, size: 0.065, bold: true });
        page.ops.push({ kind: "text", x: x + 0.48, y, text: reward, size: 0.065, tone: "soft" });
      });
    }

    return {
      sheets: finishBoardPages([page], design),
      stats: [
        { label: "Days", value: days },
        { label: "Milestones", value: milestones.size },
        { label: "Weeks", value: Math.ceil(days / 7) },
      ],
    } satisfies { sheets: BoardSheet[]; stats: { label: string; value: string | number }[] };
  },
};
