import type { MassPageElement } from "./types";

/** Ready-made layouts for a designed page. */
export type MassPageTemplate =
  | "title"
  | "lined"
  | "grid"
  | "worksheet"
  | "choices"
  | "certificate"
  | "handwriting"
  | "checklist"
  | "twocolumn";

export const MASS_PAGE_TEMPLATES: { value: MassPageTemplate; label: string }[] = [
  { value: "title", label: "Title page" },
  { value: "lined", label: "Ruled note page" },
  { value: "grid", label: "Grid page" },
  { value: "worksheet", label: "Worksheet page" },
  { value: "choices", label: "Multiple choice" },
  { value: "certificate", label: "Certificate" },
  { value: "handwriting", label: "Handwriting practice" },
  { value: "checklist", label: "Checklist" },
  { value: "twocolumn", label: "Two-column notes" },
];

const id = () => crypto.randomUUID();
const round = (value: number) => Math.round(value * 10) / 10;

function text(
  partial: Partial<MassPageElement> & { text: string }
): MassPageElement {
  return {
    id: id(),
    type: "text",
    x: 8,
    y: 8,
    w: 84,
    h: 8,
    fontSize: 12,
    color: "#25201a",
    align: "left",
    valign: "top",
    lineHeight: 1.35,
    opacity: 1,
    ...partial,
  };
}

function line(partial: Partial<MassPageElement>): MassPageElement {
  return {
    id: id(),
    type: "line",
    x: 8,
    y: 20,
    w: 84,
    h: 0.5,
    color: "#7c7465",
    strokeWidth: 0.7,
    opacity: 1,
    ...partial,
  };
}

/** Evenly spaced ruled lines across the page. */
export function ruledLines(count: number, color = "#cbbfa9"): MassPageElement[] {
  const rows = Math.max(4, Math.min(30, Math.round(count)));
  const top = 10;
  const bottom = 92;
  const step = (bottom - top) / Math.max(1, rows - 1);
  return Array.from({ length: rows }, (_, index) =>
    line({ y: round(top + index * step), color, strokeWidth: 0.6 })
  );
}

/** A square grid of rules. */
export function gridLines(cols: number, rows: number, color = "#cbbfa9"): MassPageElement[] {
  const columns = Math.max(2, Math.min(16, Math.round(cols)));
  const count = Math.max(2, Math.min(20, Math.round(rows)));
  const left = 8;
  const right = 92;
  const top = 8;
  const bottom = 92;
  const items: MassPageElement[] = [];
  for (let index = 0; index <= columns; index += 1) {
    const x = round(left + ((right - left) / columns) * index);
    items.push(
      line({ x, y: top, w: 0.4, h: bottom - top, color, strokeWidth: 0.6 })
    );
  }
  for (let index = 0; index <= count; index += 1) {
    const y = round(top + ((bottom - top) / count) * index);
    items.push(line({ x: left, y, w: right - left, h: 0.4, color, strokeWidth: 0.6 }));
  }
  return items;
}

/**
 * Handwriting rows: a solid line at the top and bottom of each row, with a dashed
 * line in the middle to show the letter height.
 */
export function handwritingLines(
  count: number,
  color = "#9c8f7a",
  top = 12,
  bottom = 92
): MassPageElement[] {
  const rows = Math.max(3, Math.min(20, Math.round(count)));
  const step = (bottom - top) / rows;
  const items: MassPageElement[] = [];
  for (let index = 0; index <= rows; index += 1) {
    const y = round(top + index * step);
    items.push(line({ x: 8, y, w: 84, color, strokeWidth: 0.5 }));
    if (index < rows) {
      items.push(
        line({
          x: 8,
          y: round(y + step / 2),
          w: 84,
          color,
          strokeWidth: 0.4,
          dash: "dashed",
        })
      );
    }
  }
  return items;
}

/** Tick boxes with a line to write on, one per row. */
export function checklistRows(
  count: number,
  color = "#9c8f7a",
  top = 12,
  bottom = 92
): MassPageElement[] {
  const rows = Math.max(3, Math.min(20, Math.round(count)));
  const step = (bottom - top) / rows;
  const size = Math.min(5, step * 0.6);
  const items: MassPageElement[] = [];
  for (let index = 0; index < rows; index += 1) {
    const y = round(top + index * step + (step - size) / 2);
    items.push({
      id: id(),
      type: "box",
      x: 8,
      y,
      w: 5,
      h: round(size),
      fill: "",
      borderColor: color,
      radius: 1,
      strokeWidth: 0.7,
      opacity: 1,
    });
    items.push(
      line({ x: 16, y: round(y + size / 2 - 0.25), w: 76, color, strokeWidth: 0.5 })
    );
  }
  return items;
}

/** Build the items for one template. */
export function templateElements(
  kind: MassPageTemplate,
  accent: string
): MassPageElement[] {
  if (kind === "title") {
    return [
      line({ x: 30, y: 30, w: 40, color: accent, strokeWidth: 0.9 }),
      text({
        text: "Your title",
        x: 10,
        y: 34,
        w: 80,
        h: 14,
        fontSize: 30,
        bold: true,
        align: "center",
        valign: "middle",
      }),
      line({ x: 30, y: 50, w: 40, color: accent, strokeWidth: 0.9 }),
      text({
        text: "A subtitle or author name",
        x: 10,
        y: 54,
        w: 80,
        h: 8,
        fontSize: 12,
        italic: true,
        align: "center",
        color: "#7c7465",
      }),
    ];
  }

  if (kind === "lined") {
    return ruledLines(16);
  }

  if (kind === "grid") {
    return gridLines(10, 14);
  }

  if (kind === "handwriting") {
    return [
      text({
        text: "Handwriting practice",
        x: 8,
        y: 4,
        w: 84,
        h: 8,
        fontSize: 18,
        bold: true,
      }),
      text({
        text: "Trace each line with a pencil.",
        x: 8,
        y: 12,
        w: 84,
        h: 4,
        fontSize: 9,
        italic: true,
        color: "#7c7465",
      }),
      ...handwritingLines(8, "#9c8f7a", 20, 92),
    ];
  }

  if (kind === "checklist") {
    return [
      text({ text: "Checklist", x: 8, y: 4, w: 84, h: 8, fontSize: 18, bold: true }),
      ...checklistRows(9, "#9c8f7a", 18, 92),
    ];
  }

  if (kind === "twocolumn") {
    const items: MassPageElement[] = [
      text({ text: "Notes", x: 8, y: 4, w: 84, h: 8, fontSize: 18, bold: true }),
      line({ x: 50, y: 18, w: 0.4, h: 74, color: "#cbbfa9", strokeWidth: 0.6 }),
    ];
    for (let index = 0; index < 14; index += 1) {
      const y = round(20 + index * 5.1);
      items.push(line({ x: 8, y, w: 38, color: "#cbbfa9", strokeWidth: 0.6 }));
      items.push(line({ x: 54, y, w: 38, color: "#cbbfa9", strokeWidth: 0.6 }));
    }
    return items;
  }

  if (kind === "worksheet") {
    return [
      text({ text: "Name:", x: 8, y: 6, w: 34, h: 5, fontSize: 10, bold: true }),
      line({ x: 24, y: 12, w: 22, color: "#7c7465" }),
      text({ text: "Date:", x: 54, y: 6, w: 18, h: 5, fontSize: 10, bold: true }),
      line({ x: 64, y: 12, w: 28, color: "#7c7465" }),
      text({
        text: "Worksheet title",
        x: 8,
        y: 16,
        w: 84,
        h: 8,
        fontSize: 20,
        bold: true,
        color: "#25201a",
      }),
      text({
        text: "Write your answer on each line.",
        x: 8,
        y: 25,
        w: 84,
        h: 5,
        fontSize: 10,
        italic: true,
        color: "#7c7465",
      }),
      ...ruledLines(11).map((item) => ({
        ...item,
        id: id(),
        y: round(32 + (item.y - 10) * 0.85),
      })),
    ];
  }

  if (kind === "choices") {
    const items: MassPageElement[] = [
      text({
        text: "Question 1",
        x: 8,
        y: 8,
        w: 84,
        h: 6,
        fontSize: 13,
        bold: true,
      }),
    ];
    ["A", "B", "C", "D"].forEach((letter, index) => {
      const y = 18 + index * 12;
      items.push({
        id: id(),
        type: "box",
        x: 8,
        y,
        w: 84,
        h: 9,
        fill: "#fbf7ee",
        borderColor: accent,
        radius: 4,
        strokeWidth: 0.6,
        opacity: 1,
      });
      items.push(
        text({
          text: `${letter}.  Answer ${letter}`,
          x: 11,
          y: y + 2,
          w: 78,
          h: 5,
          fontSize: 11,
        })
      );
    });
    return items;
  }

  return [
    {
      id: id(),
      type: "box",
      x: 8,
      y: 12,
      w: 84,
      h: 76,
      fill: "#fbf7ee",
      borderColor: accent,
      radius: 2,
      strokeWidth: 1.2,
      dash: "solid",
      opacity: 1,
    },
    text({
      text: "Certificate of Completion",
      x: 14,
      y: 20,
      w: 72,
      h: 10,
      fontSize: 22,
      bold: true,
      align: "center",
      color: "#25201a",
    }),
    text({
      text: "This certificate is awarded to",
      x: 14,
      y: 33,
      w: 72,
      h: 5,
      fontSize: 11,
      align: "center",
      color: "#7c7465",
    }),
    line({ x: 22, y: 46, w: 56, color: "#7c7465", strokeWidth: 0.8 }),
    text({
      text: "Name",
      x: 22,
      y: 47,
      w: 56,
      h: 5,
      fontSize: 9,
      align: "center",
      color: "#a89e8c",
    }),
    line({ x: 26, y: 62, w: 22, color: "#7c7465", strokeWidth: 0.8 }),
    line({ x: 52, y: 62, w: 22, color: "#7c7465", strokeWidth: 0.8 }),
    text({
      text: "Date",
      x: 26,
      y: 63,
      w: 22,
      h: 4,
      fontSize: 9,
      align: "center",
      color: "#a89e8c",
    }),
    text({
      text: "Signature",
      x: 52,
      y: 63,
      w: 22,
      h: 4,
      fontSize: 9,
      align: "center",
      color: "#a89e8c",
    }),
  ];
}
