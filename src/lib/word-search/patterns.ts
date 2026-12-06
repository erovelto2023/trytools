import type { DecorativePattern } from "./types";
import { mulberry32 } from "./generator";
import type { Rect } from "./layout";

export type Point = { x: number; y: number };

export type Shape =
  | { kind: "circle"; cx: number; cy: number; r: number }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number }
  | { kind: "polygon"; points: Point[]; closed: boolean };

function petal(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  angle: number,
  widthRad: number
): Shape {
  const steps = 16;
  const side: Point[] = [];
  const other: Point[] = [];
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const radius = inner + (outer - inner) * Math.sin(Math.PI * t);
    const spread = widthRad * Math.sin(Math.PI * t);
    side.push({
      x: cx + Math.cos(angle - spread) * radius,
      y: cy + Math.sin(angle - spread) * radius,
    });
    other.unshift({
      x: cx + Math.cos(angle + spread) * radius,
      y: cy + Math.sin(angle + spread) * radius,
    });
  }
  return { kind: "polygon", points: [...side, ...other], closed: true };
}

function star(cx: number, cy: number, outer: number, inner: number, rotation = -Math.PI / 2): Shape {
  const points: Point[] = [];
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = rotation + (Math.PI * index) / 5;
    points.push({ x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
  }
  return { kind: "polygon", points, closed: true };
}

function rotatedBlock(cx: number, cy: number, w: number, h: number, angle: number): Shape {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: w / 2, y: h / 2 },
    { x: -w / 2, y: h / 2 },
  ];
  return {
    kind: "polygon",
    points: corners.map((corner) => ({
      x: cx + corner.x * cos - corner.y * sin,
      y: cy + corner.x * sin + corner.y * cos,
    })),
    closed: true,
  };
}

function waveLine(
  rect: Rect,
  y: number,
  amplitude: number,
  wavelength: number,
  phase = 0
): Shape[] {
  const shapes: Shape[] = [];
  const steps = 48;
  for (let index = 0; index < steps; index += 1) {
    const x1 = rect.x + (rect.w * index) / steps;
    const x2 = rect.x + (rect.w * (index + 1)) / steps;
    const t1 = (index / steps) * Math.PI * 2 * (rect.w / wavelength) + phase;
    const t2 = ((index + 1) / steps) * Math.PI * 2 * (rect.w / wavelength) + phase;
    shapes.push({
      kind: "line",
      x1,
      y1: y + Math.sin(t1) * amplitude,
      x2,
      y2: y + Math.sin(t2) * amplitude,
    });
  }
  return shapes;
}

/** Outline artwork for decorative and cover pages, in page inches. */
export function decorativeShapes(
  pattern: DecorativePattern,
  rect: Rect,
  seed = 7
): Shape[] {
  const random = mulberry32(seed);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const scale = Math.min(rect.w, rect.h);
  const shapes: Shape[] = [];

  if (pattern === "mandala") {
    const radius = scale * 0.38;
    [0.22, 0.36, 0.52, 0.68, 0.84, 1].forEach((factor, index) => {
      shapes.push({ kind: "circle", cx, cy, r: radius * factor });
      if (index === 1 || index === 3) {
        const petals = index === 1 ? 8 : 16;
        for (let petalIndex = 0; petalIndex < petals; petalIndex += 1) {
          const angle = (Math.PI * 2 * petalIndex) / petals;
          shapes.push(
            petal(
              cx,
              cy,
              radius * (factor - 0.14),
              radius * (factor + 0.12),
              angle,
              index === 1 ? Math.PI / 12 : Math.PI / 20
            )
          );
        }
      }
    });
    for (let dot = 0; dot < 24; dot += 1) {
      const angle = (Math.PI * 2 * dot) / 24;
      shapes.push({
        kind: "circle",
        cx: cx + Math.cos(angle) * radius * 0.94,
        cy: cy + Math.sin(angle) * radius * 0.94,
        r: scale * 0.008,
      });
    }
    return shapes;
  }

  if (pattern === "petals") {
    const radius = scale * 0.36;
    shapes.push({ kind: "circle", cx, cy, r: radius * 0.16 });
    for (let index = 0; index < 8; index += 1) {
      const angle = (Math.PI * 2 * index) / 8;
      shapes.push(petal(cx, cy, radius * 0.12, radius, angle, Math.PI / 9));
    }
    shapes.push({ kind: "circle", cx, cy, r: radius * 1.12 });
    return shapes;
  }

  if (pattern === "bubbles") {
    for (let index = 0; index < 22; index += 1) {
      shapes.push({
        kind: "circle",
        cx: rect.x + random() * rect.w,
        cy: rect.y + random() * rect.h,
        r: scale * (0.014 + random() * 0.05),
      });
    }
    return shapes;
  }

  if (pattern === "stars") {
    for (let index = 0; index < 18; index += 1) {
      const size = scale * (0.016 + random() * 0.03);
      shapes.push(
        star(
          rect.x + size + random() * (rect.w - size * 2),
          rect.y + size + random() * (rect.h - size * 2),
          size,
          size * 0.42,
          random() * Math.PI
        )
      );
    }
    return shapes;
  }

  if (pattern === "confetti") {
    for (let index = 0; index < 60; index += 1) {
      shapes.push(
        rotatedBlock(
          rect.x + random() * rect.w,
          rect.y + random() * rect.h,
          scale * (0.012 + random() * 0.03),
          scale * (0.006 + random() * 0.014),
          random() * Math.PI
        )
      );
    }
    return shapes;
  }

  const amplitude = scale * 0.022;
  const wavelength = rect.w / 5;
  for (let line = 0; line < 7; line += 1) {
    shapes.push(
      ...waveLine(rect, rect.y + (rect.h * (line + 1)) / 8, amplitude, wavelength, line * 0.6)
    );
  }
  return shapes;
}
