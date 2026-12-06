import type { LabShape } from "../wordlab/types";
import { makeRandom } from "../wordlab/sheet";

/** Shapes are drawn in a 100 × 100 box and stretched to the art window. */

function starPoints(cx: number, cy: number, outer: number, inner: number, points = 5): [number, number][] {
  const result: [number, number][] = [];
  for (let index = 0; index < points * 2; index += 1) {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (index * Math.PI) / points;
    result.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
  }
  return result;
}

/** A crest-like motif for creature cards, varied by the card seed. */
export function creatureEmblem(seed: number): LabShape[] {
  const random = makeRandom(seed * 97 + 13);
  const shapes: LabShape[] = [];
  const rings = 2 + Math.floor(random() * 2);
  for (let index = 0; index < rings; index += 1) {
    shapes.push({
      kind: "circle",
      cx: 50,
      cy: 48,
      r: 40 - index * 8,
      fill: index === 0 ? "light" : "none",
      stroke: "soft",
      width: 1,
    });
  }
  const motif = Math.floor(random() * 3);
  if (motif === 0) {
    shapes.push({ kind: "polygon", points: starPoints(50, 46, 26, 11), fill: "accent", stroke: "ink", width: 1 });
  } else if (motif === 1) {
    shapes.push({ kind: "polygon", points: [[50, 18], [72, 62], [28, 62]], fill: "accent", stroke: "ink", width: 1 });
    shapes.push({ kind: "polygon", points: [[50, 82], [72, 38], [28, 38]], fill: "none", stroke: "ink", width: 1 });
  } else {
    shapes.push({ kind: "rect", x: 30, y: 26, w: 40, h: 40, fill: "accent", stroke: "ink", width: 1, rx: 3 });
    shapes.push({ kind: "polygon", points: starPoints(50, 46, 22, 9, 6), fill: "white", stroke: "ink", width: 1 });
  }
  const sparks = 3 + Math.floor(random() * 3);
  for (let index = 0; index < sparks; index += 1) {
    const angle = random() * Math.PI * 2;
    const distance = 30 + random() * 14;
    shapes.push({
      kind: "circle",
      cx: 50 + Math.cos(angle) * distance,
      cy: 46 + Math.sin(angle) * distance,
      r: 1.6 + random() * 1.6,
      fill: "ink",
      stroke: "none",
    });
  }
  return shapes;
}

const MEMORY_SYMBOLS = [
  "star",
  "moon",
  "sun",
  "leaf",
  "fish",
  "key",
  "heart",
  "bolt",
  "flower",
  "mushroom",
  "anchor",
  "cloud",
  "diamond",
  "arrow",
  "crown",
  "tree",
] as const;

export type MemorySymbol = (typeof MEMORY_SYMBOLS)[number];

export function memorySymbols(count: number): MemorySymbol[] {
  return [...MEMORY_SYMBOLS].slice(0, Math.max(1, Math.min(MEMORY_SYMBOLS.length, count)));
}

/** Simple, bold shapes that read at 2.5 inches and print cleanly in one ink. */
export function memorySymbolArt(name: string): LabShape[] {
  const ink = { stroke: "ink" as const, width: 1.6 };
  const filled = { fill: "accent" as const, stroke: "ink" as const, width: 1.4 };
  switch (name) {
    case "moon":
      return [
        { kind: "circle", cx: 50, cy: 50, r: 34, fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "circle", cx: 64, cy: 42, r: 30, fill: "white", stroke: "none" },
      ];
    case "sun":
      return [
        { kind: "circle", cx: 50, cy: 50, r: 22, ...filled },
        ...Array.from({ length: 8 }, (_, index) => {
          const angle = (index * Math.PI) / 4;
          return {
            kind: "line" as const,
            x1: 50 + Math.cos(angle) * 28,
            y1: 50 + Math.sin(angle) * 28,
            x2: 50 + Math.cos(angle) * 38,
            y2: 50 + Math.sin(angle) * 38,
            ...ink,
          };
        }),
      ];
    case "leaf":
      return [
        { kind: "polygon", points: [[50, 14], [76, 50], [50, 86], [24, 50]], fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "line", x1: 50, y1: 22, x2: 50, y2: 78, stroke: "ink", width: 1.4 },
      ];
    case "fish":
      return [
        { kind: "polygon", points: [[24, 50], [66, 28], [66, 72]], fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "polygon", points: [[66, 50], [86, 34], [86, 66]], fill: "none", stroke: "ink", width: 1.4 },
        { kind: "circle", cx: 36, cy: 44, r: 3, fill: "ink", stroke: "none" },
      ];
    case "key":
      return [
        { kind: "circle", cx: 34, cy: 50, r: 16, fill: "none", stroke: "ink", width: 2.2 },
        { kind: "rect", x: 48, y: 46, w: 36, h: 8, fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "rect", x: 68, y: 54, w: 6, h: 12, fill: "accent", stroke: "ink", width: 1.2 },
        { kind: "rect", x: 78, y: 54, w: 6, h: 8, fill: "accent", stroke: "ink", width: 1.2 },
      ];
    case "heart":
      return [
        { kind: "circle", cx: 36, cy: 40, r: 18, fill: "accent", stroke: "ink", width: 1.2 },
        { kind: "circle", cx: 64, cy: 40, r: 18, fill: "accent", stroke: "ink", width: 1.2 },
        { kind: "polygon", points: [[20, 48], [80, 48], [50, 86]], fill: "accent", stroke: "ink", width: 1.4 },
      ];
    case "bolt":
      return [{ kind: "polygon", points: [[58, 10], [26, 54], [46, 54], [38, 90], [74, 42], [52, 42]], fill: "accent", stroke: "ink", width: 1.4 }];
    case "flower":
      return [
        ...Array.from({ length: 6 }, (_, index) => {
          const angle = (index * Math.PI) / 3;
          return {
            kind: "circle" as const,
            cx: 50 + Math.cos(angle) * 17,
            cy: 46 + Math.sin(angle) * 17,
            r: 13,
            fill: "accent" as const,
            stroke: "ink" as const,
            width: 1.2,
          };
        }),
        { kind: "circle", cx: 50, cy: 46, r: 9, fill: "white", stroke: "ink", width: 1.2 },
        { kind: "line", x1: 50, y1: 62, x2: 50, y2: 90, stroke: "ink", width: 2 },
      ];
    case "mushroom":
      return [
        { kind: "polygon", points: [[16, 50], [50, 16], [84, 50]], fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "rect", x: 38, y: 50, w: 24, h: 34, fill: "white", stroke: "ink", width: 1.4, rx: 3 },
        { kind: "circle", cx: 42, cy: 38, r: 3, fill: "white", stroke: "none" },
        { kind: "circle", cx: 60, cy: 32, r: 2.5, fill: "white", stroke: "none" },
      ];
    case "anchor":
      return [
        { kind: "circle", cx: 50, cy: 20, r: 8, fill: "none", stroke: "ink", width: 2.4 },
        { kind: "line", x1: 50, y1: 28, x2: 50, y2: 82, stroke: "ink", width: 2.4 },
        { kind: "line", x1: 32, y1: 42, x2: 68, y2: 42, stroke: "ink", width: 2.4 },
        { kind: "polygon", points: [[22, 60], [50, 90], [78, 60], [66, 58], [50, 76], [34, 58]], fill: "accent", stroke: "ink", width: 1.4 },
      ];
    case "cloud":
      return [
        { kind: "circle", cx: 34, cy: 54, r: 16, fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "circle", cx: 50, cy: 42, r: 20, fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "circle", cx: 68, cy: 54, r: 15, fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "rect", x: 26, y: 52, w: 50, h: 16, fill: "accent", stroke: "none" },
      ];
    case "diamond":
      return [
        { kind: "polygon", points: [[50, 12], [82, 48], [50, 88], [18, 48]], fill: "accent", stroke: "ink", width: 1.6 },
        { kind: "line", x1: 28, y1: 38, x2: 72, y2: 38, stroke: "ink", width: 1 },
        { kind: "line", x1: 50, y1: 12, x2: 50, y2: 88, stroke: "ink", width: 1 },
      ];
    case "arrow":
      return [
        { kind: "line", x1: 20, y1: 50, x2: 76, y2: 50, stroke: "ink", width: 3 },
        { kind: "polygon", points: [[90, 50], [66, 30], [66, 70]], fill: "accent", stroke: "ink", width: 1.4 },
      ];
    case "crown":
      return [
        { kind: "polygon", points: [[18, 70], [18, 30], [36, 50], [50, 22], [64, 50], [82, 30], [82, 70]], fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "rect", x: 18, y: 70, w: 64, h: 12, fill: "none", stroke: "ink", width: 1.4 },
        { kind: "circle", cx: 50, cy: 76, r: 3, fill: "ink", stroke: "none" },
      ];
    case "tree":
      return [
        { kind: "polygon", points: [[50, 12], [30, 44], [70, 44]], fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "polygon", points: [[50, 30], [24, 64], [76, 64]], fill: "accent", stroke: "ink", width: 1.4 },
        { kind: "rect", x: 44, y: 62, w: 12, h: 26, fill: "white", stroke: "ink", width: 1.4 },
      ];
    case "star":
    default:
      return [{ kind: "polygon", points: starPoints(50, 50, 40, 17), fill: "accent", stroke: "ink", width: 1.5 }];
  }
}

/** Suit glyphs drawn around a centre point; r is roughly the glyph radius. */
export function suitShapes(suit: "hearts" | "diamonds" | "clubs" | "spades", cx: number, cy: number, r: number): LabShape[] {
  const hue = { fill: "ink" as const, stroke: "none" as const };
  if (suit === "diamonds") {
    return [{ kind: "polygon", points: [[cx, cy - r], [cx + r * 0.72, cy], [cx, cy + r], [cx - r * 0.72, cy]], ...hue }];
  }
  if (suit === "hearts") {
    return [
      { kind: "circle", cx: cx - r * 0.44, cy: cy - r * 0.3, r: r * 0.52, ...hue },
      { kind: "circle", cx: cx + r * 0.44, cy: cy - r * 0.3, r: r * 0.52, ...hue },
      { kind: "polygon", points: [[cx - r * 0.93, cy - r * 0.12], [cx + r * 0.93, cy - r * 0.12], [cx, cy + r]], ...hue },
    ];
  }
  if (suit === "clubs") {
    return [
      { kind: "circle", cx, cy: cy - r * 0.45, r: r * 0.5, ...hue },
      { kind: "circle", cx: cx - r * 0.55, cy: cy + r * 0.2, r: r * 0.5, ...hue },
      { kind: "circle", cx: cx + r * 0.55, cy: cy + r * 0.2, r: r * 0.5, ...hue },
      { kind: "rect", x: cx - r * 0.12, y: cy + r * 0.25, w: r * 0.24, h: r * 0.62, ...hue },
    ];
  }
  return [
    { kind: "polygon", points: [[cx, cy - r], [cx + r * 0.85, cy + r * 0.35], [cx, cy + r * 0.1], [cx - r * 0.85, cy + r * 0.35]], ...hue },
    { kind: "rect", x: cx - r * 0.12, y: cy + r * 0.1, w: r * 0.24, h: r * 0.8, ...hue },
    { kind: "circle", cx: cx - r * 0.42, cy: cy + r * 0.62, r: r * 0.24, ...hue },
    { kind: "circle", cx: cx + r * 0.42, cy: cy + r * 0.62, r: r * 0.24, ...hue },
  ];
}

export const SUIT_NAME: Record<"hearts" | "diamonds" | "clubs" | "spades", string> = {
  hearts: "Hearts",
  diamonds: "Diamonds",
  clubs: "Clubs",
  spades: "Spades",
};
