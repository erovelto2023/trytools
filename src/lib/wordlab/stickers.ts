/**
 * Small pictures a person can drop inside a connect-the-dots sheet, such as
 * eyes on a dog. Each sticker draws with the same plain shapes as the rest of
 * the worksheet, so it prints in the PDF and shows in the preview.
 */
import type { LabShape } from "./types";

export type StickerKind = "eyes" | "smile" | "nose" | "heart" | "star" | "sparkle" | "paw" | "flower" | "sun";

export const STICKERS: { kind: StickerKind; label: string }[] = [
  { kind: "eyes", label: "Eyes" },
  { kind: "smile", label: "Smile" },
  { kind: "nose", label: "Nose" },
  { kind: "heart", label: "Heart" },
  { kind: "star", label: "Star" },
  { kind: "sparkle", label: "Sparkle" },
  { kind: "paw", label: "Paw" },
  { kind: "flower", label: "Flower" },
  { kind: "sun", label: "Sun" },
];

const rad = (degrees: number) => (degrees * Math.PI) / 180;

function circle(cx: number, cy: number, r: number, fill: "white" | "light" | "ink" = "white"): LabShape {
  return { kind: "circle", cx, cy, r, fill, stroke: "ink", width: 0.6 };
}

function star(x: number, y: number, outer: number, inner: number, spikes = 5): LabShape {
  const points: [number, number][] = [];
  for (let index = 0; index < spikes * 2; index += 1) {
    const angle = rad(-90 + (index * 180) / spikes);
    const radius = index % 2 === 0 ? outer : inner;
    points.push([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]);
  }
  return { kind: "polygon", points, fill: "light", stroke: "ink", width: 0.6 };
}

function heart(x: number, y: number, size: number): LabShape {
  const points: [number, number][] = [];
  for (let step = 0; step < 24; step += 1) {
    const t = (step / 24) * Math.PI * 2;
    const px = 16 * Math.sin(t) ** 3;
    const py = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    points.push([x + (px / 17) * size, y - (py / 17) * size]);
  }
  return { kind: "polygon", points, fill: "light", stroke: "ink", width: 0.6 };
}

/** Builds the picture for one sticker, centred on a point. */
export function stickerShapes(kind: StickerKind, x: number, y: number, size: number): LabShape[] {
  const half = size / 2;

  if (kind === "eyes") {
    const eye = Math.max(1.6, size * 0.2);
    return [
      circle(x - half * 0.5, y, eye * 1.5, "white"),
      circle(x + half * 0.5, y, eye * 1.5, "white"),
      circle(x - half * 0.5, y, eye * 0.65, "ink"),
      circle(x + half * 0.5, y, eye * 0.65, "ink"),
    ];
  }

  if (kind === "smile") {
    const shapes: LabShape[] = [];
    const steps = 8;
    for (let step = 0; step < steps; step += 1) {
      const a = Math.PI * (0.15 + (0.7 * step) / steps);
      const b = Math.PI * (0.15 + (0.7 * (step + 1)) / steps);
      shapes.push({
        kind: "line",
        x1: x - Math.cos(a) * half,
        y1: y - Math.sin(a) * half * 0.8,
        x2: x - Math.cos(b) * half,
        y2: y - Math.sin(b) * half * 0.8,
        stroke: "ink",
        width: 1.4,
      });
    }
    return shapes;
  }

  if (kind === "nose") {
    return [{ kind: "polygon", points: [[x, y + half * 0.5], [x - half * 0.55, y - half * 0.4], [x + half * 0.55, y - half * 0.4]], fill: "light", stroke: "ink", width: 0.6 }];
  }

  if (kind === "heart") return [heart(x, y, half)];

  if (kind === "star") return [star(x, y, half, half * 0.45)];

  if (kind === "sparkle") return [star(x, y, half, half * 0.28, 4)];

  if (kind === "paw") {
    return [
      circle(x, y + half * 0.35, half * 0.55, "light"),
      circle(x - half * 0.62, y - half * 0.2, half * 0.26, "light"),
      circle(x - half * 0.22, y - half * 0.52, half * 0.26, "light"),
      circle(x + half * 0.22, y - half * 0.52, half * 0.26, "light"),
      circle(x + half * 0.62, y - half * 0.2, half * 0.26, "light"),
    ];
  }

  if (kind === "flower") {
    const shapes: LabShape[] = [];
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = rad(-90 + (petal * 360) / 5);
      shapes.push(circle(x + Math.cos(angle) * half * 0.55, y + Math.sin(angle) * half * 0.55, half * 0.42, "white"));
    }
    shapes.push(circle(x, y, half * 0.3, "light"));
    return shapes;
  }

  if (kind === "sun") {
    const shapes: LabShape[] = [circle(x, y, half * 0.55, "light")];
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = rad((ray * 360) / 8);
      shapes.push({
        kind: "line",
        x1: x + Math.cos(angle) * half * 0.68,
        y1: y + Math.sin(angle) * half * 0.68,
        x2: x + Math.cos(angle) * half * 0.98,
        y2: y + Math.sin(angle) * half * 0.98,
        stroke: "ink",
        width: 1,
      });
    }
    return shapes;
  }

  return [];
}

/** The designs a person placed on the sheet, as kept in the puzzle file. */
export type DotDesign = {
  dots: [number, number][];
  stickers: { kind: StickerKind; x: number; y: number; size: number }[];
  /** How strong the photo guide looks in the designer, 0 to 100. */
  opacity: number;
  /** The see-through picture for this design, as a small data URL. */
  photo?: string;
};

export const EMPTY_DESIGN: DotDesign = { dots: [], stickers: [], opacity: 35 };

/** A guide picture is a small data URL, never a link to another site. */
function cleanPhoto(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (!value.startsWith("data:image/")) return undefined;
  if (value.length > 900_000) return undefined;
  return value;
}

export function parseDotDesign(value: string | undefined): DotDesign {
  if (!value) return { ...EMPTY_DESIGN };
  try {
    const parsed = JSON.parse(value) as Partial<DotDesign>;
    const dots = Array.isArray(parsed.dots)
      ? parsed.dots.filter(
          (point): point is [number, number] =>
            Array.isArray(point) && point.length === 2 && Number.isFinite(point[0]) && Number.isFinite(point[1])
        )
      : [];
    const stickers = Array.isArray(parsed.stickers)
      ? parsed.stickers.filter(
          (item) =>
            item &&
            STICKERS.some((known) => known.kind === item.kind) &&
            Number.isFinite(item.x) &&
            Number.isFinite(item.y) &&
            Number.isFinite(item.size)
        )
      : [];
    const photo = cleanPhoto(parsed.photo);
    return {
      dots,
      stickers: stickers.slice(0, 30),
      opacity: Number.isFinite(parsed.opacity) ? Math.max(0, Math.min(100, Number(parsed.opacity))) : EMPTY_DESIGN.opacity,
      ...(photo ? { photo } : {}),
    };
  } catch {
    return { ...EMPTY_DESIGN };
  }
}

export function encodeDotDesign(design: DotDesign): string {
  return JSON.stringify(design);
}

/** All sticker pictures on the sheet, ready to draw. */
export function designShapes(design: DotDesign): LabShape[] {
  return design.stickers.flatMap((sticker) => stickerShapes(sticker.kind, sticker.x, sticker.y, sticker.size));
}
