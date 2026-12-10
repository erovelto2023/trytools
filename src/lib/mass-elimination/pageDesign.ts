import type { MassExtraPage, MassPageElement } from "./types";

/** Default values for a new item on a designed page. */
export function newPageElement(
  type: MassPageElement["type"],
  accent: string
): MassPageElement {
  const id = crypto.randomUUID();
  if (type === "image") {
    return { id, type, x: 15, y: 20, w: 70, h: 30, opacity: 1 };
  }
  if (type === "box") {
    return {
      id,
      type,
      x: 10,
      y: 12,
      w: 42,
      h: 16,
      fill: "#fbf7ee",
      borderColor: accent,
      radius: 6,
      strokeWidth: 1,
      opacity: 1,
    };
  }
  if (type === "names") {
    return {
      id,
      type,
      x: 8,
      y: 12,
      w: 84,
      h: 60,
      color: "#34302a",
      // Interior book pages print white; the author can pick another colour.
      fill: "#ffffff",
      fontSize: 7,
      lineHeight: 1.35,
      align: "left",
      valign: "top",
      opacity: 1,
    };
  }
  if (type === "line") {
    return {
      id,
      type,
      x: 10,
      y: 22,
      w: 80,
      h: 0.8,
      color: accent,
      strokeWidth: 1,
      opacity: 1,
    };
  }
  return {
    id,
    type: "text",
    x: 10,
    y: 12,
    w: 80,
    h: 8,
    text: "",
    color: "#25201a",
    fontSize: 14,
    align: "left",
    valign: "top",
    lineHeight: 1.35,
    opacity: 1,
  };
}

/**
 * Turn an old text page (heading, body or stacked blocks) into free-placed items.
 * The result is a starting point the author can move and restyle.
 */
export function seedPageElements(page: MassExtraPage, accent: string): MassPageElement[] {
  if ((page.elements ?? []).length > 0) return page.elements;
  const items: MassPageElement[] = [];
  let y = 8;
  const add = (item: MassPageElement) => {
    items.push(item);
    y = Math.min(94, y + item.h + 2.5);
  };

  if (page.heading.trim()) {
    items.push({
      id: crypto.randomUUID(),
      type: "text",
      x: 8,
      y,
      w: 84,
      h: 8,
      text: page.heading.trim(),
      color: "#25201a",
      fontSize: 24,
      bold: true,
      align: "left",
    });
    y += 11;
  }

  for (const block of page.blocks ?? []) {
    if (block.type === "text" && block.text.trim()) {
      const h = Math.max(6, Math.ceil(block.text.length / 62) * 4.4);
      add({
        id: crypto.randomUUID(),
        type: "text",
        x: 8,
        y,
        w: 84,
        h,
        text: block.text,
        color: "#25201a",
        fontSize: 11,
        align: "left",
      });
    } else if (block.type === "image") {
      items.push({
        id: crypto.randomUUID(),
        type: "image",
        x: 14,
        y,
        w: 72,
        h: 26,
        src: block.src,
      });
      y += 28;
      if (block.caption.trim()) {
        add({
          id: crypto.randomUUID(),
          type: "text",
          x: 8,
          y,
          w: 84,
          h: 5,
          text: block.caption,
          color: "#7c7465",
          fontSize: 9,
          italic: true,
          align: "center",
        });
      }
    } else if (block.type === "clue") {
      const boxHeight = 14 + block.lines * 4;
      items.push({
        id: crypto.randomUUID(),
        type: "box",
        x: 8,
        y,
        w: 84,
        h: boxHeight,
        fill: "#fbf7ee",
        borderColor: accent,
        radius: 6,
        strokeWidth: 1,
      });
      let inner = y + 3;
      if (block.title.trim()) {
        items.push({
          id: crypto.randomUUID(),
          type: "text",
          x: 11,
          y: inner,
          w: 78,
          h: 5,
          text: block.title,
          color: "#25201a",
          fontSize: 11,
          bold: true,
          align: "left",
        });
        inner += 5;
      }
      if (block.text.trim()) {
        items.push({
          id: crypto.randomUUID(),
          type: "text",
          x: 11,
          y: inner,
          w: 78,
          h: 10,
          text: block.text,
          color: "#34302a",
          fontSize: 9.5,
          align: "left",
        });
        inner += 10;
      }
      for (let index = 0; index < block.lines; index += 1) {
        items.push({
          id: crypto.randomUUID(),
          type: "line",
          x: 11,
          y: inner + index * 3.6,
          w: 78,
          h: 0.5,
          color: "#d1c4af",
          strokeWidth: 0.6,
        });
      }
      y = Math.min(94, y + boxHeight + 3);
    } else if (block.type === "quote") {
      items.push({
        id: crypto.randomUUID(),
        type: "line",
        x: 8,
        y,
        w: 0.6,
        h: 8,
        color: accent,
        strokeWidth: 2,
      });
      add({
        id: crypto.randomUUID(),
        type: "text",
        x: 11,
        y,
        w: 81,
        h: 8,
        text: block.text,
        color: "#34302a",
        fontSize: 11,
        italic: true,
        align: "left",
      });
      if (block.source.trim()) {
        add({
          id: crypto.randomUUID(),
          type: "text",
          x: 11,
          y,
          w: 81,
          h: 4,
          text: `- ${block.source}`,
          color: "#7c7465",
          fontSize: 8.5,
          align: "left",
        });
      }
    } else if (block.type === "divider") {
      items.push({
        id: crypto.randomUUID(),
        type: "line",
        x: 8,
        y,
        w: 84,
        h: 0.5,
        color: accent,
        strokeWidth: 0.8,
      });
      y += 3;
    }
  }

  if (items.length === 0 && page.body.trim()) {
    items.push({
      id: crypto.randomUUID(),
      type: "text",
      x: 8,
      y: 8,
      w: 84,
      h: 60,
      text: page.body,
      color: "#25201a",
      fontSize: 11,
      align: "left",
    });
  }

  if (items.length === 0) {
    items.push({
      id: crypto.randomUUID(),
      type: "text",
      x: 10,
      y: 10,
      w: 80,
      h: 9,
      text: "Your page title",
      color: "#25201a",
      fontSize: 24,
      bold: true,
      align: "left",
    });
  }

  return items;
}
