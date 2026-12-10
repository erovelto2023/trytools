/**
 * Silhouettes for the shape mazes. Every shape is a few polygons and ellipses
 * in a 100 x 100 box, so a grid mask can be sampled without a canvas.
 * These outlines are drawn for TryTools. They are not copied from any other site.
 */

export type ShapePart =
  | { kind: "poly"; points: [number, number][] }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number };

export type MazeShape = {
  id: string;
  label: string;
  parts: ShapePart[];
  /** Cut this area out of the filled shape. */
  holes?: ShapePart[];
};

/** The square of a picture that holds the subject, as 0 to 1 fractions. */
export type ShapeCrop = { x: number; y: number; w: number; h: number };

/** A higher-resolution mask, as made from an uploaded image. */
export type ShapeSource = {
  id: string;
  label: string;
  mask?: boolean[][];
  /** The part of the picture that the mask was cut from. */
  crop?: ShapeCrop;
};

const circle = (cx: number, cy: number, r: number): ShapePart => ({
  kind: "ellipse",
  cx,
  cy,
  rx: r,
  ry: r,
});

const ellipse = (cx: number, cy: number, rx: number, ry: number): ShapePart => ({
  kind: "ellipse",
  cx,
  cy,
  rx,
  ry,
});

const poly = (points: [number, number][]): ShapePart => ({ kind: "poly", points });

/* Each point gets a flat tip, so a cell grid keeps it. A sharp point can fall
   between the cells and vanish. */
function starPoints(points: number, outer: number, inner: number, cx = 50, cy = 50) {
  const step = 360 / points;
  const around = (degrees: number, radius: number) => {
    const angle = (degrees * Math.PI) / 180;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as [number, number];
  };
  const result: [number, number][] = [];
  for (let index = 0; index < points; index += 1) {
    const tip = -90 + index * step;
    result.push(around(tip - 7, outer), around(tip + 7, outer), around(tip + step / 2, inner));
  }
  return result;
}

/* The classic heart curve, turned the right way up for a screen. */
const HEART: [number, number][] = Array.from({ length: 80 }, (_, index) => {
  const t = (index / 80) * Math.PI * 2;
  const x = 16 * Math.sin(t) ** 3;
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return [50 + x * 2.3, 50 - y * 2.3] as [number, number];
});

export const MAZE_SHAPES: MazeShape[] = [
  {
    id: "star",
    label: "Star",
    parts: [poly(starPoints(5, 48, 20))],
  },
  {
    id: "heart",
    label: "Heart",
    parts: [poly(HEART)],
  },
  {
    id: "moon",
    label: "Moon",
    parts: [circle(50, 50, 42)],
    holes: [circle(68, 40, 34)],
  },
  {
    id: "cloud",
    label: "Cloud",
    parts: [
      circle(30, 58, 18),
      circle(50, 48, 24),
      circle(70, 58, 18),
      ellipse(50, 62, 34, 16),
    ],
  },
  {
    id: "fish",
    label: "Fish",
    parts: [
      ellipse(45, 52, 34, 22),
      poly([
        [74, 52],
        [98, 30],
        [98, 74],
      ]),
    ],
  },
  {
    id: "cat",
    label: "Cat",
    parts: [
      ellipse(50, 56, 33, 29),
      poly([
        [20, 38],
        [18, 6],
        [44, 28],
      ]),
      poly([
        [80, 38],
        [82, 6],
        [56, 28],
      ]),
    ],
  },
  {
    id: "rabbit",
    label: "Rabbit",
    parts: [
      ellipse(50, 64, 24, 22),
      ellipse(38, 26, 9, 22),
      ellipse(62, 26, 9, 22),
    ],
  },
  {
    id: "bird",
    label: "Bird",
    parts: [
      ellipse(45, 58, 30, 22),
      circle(66, 40, 13),
      poly([
        [78, 42],
        [96, 46],
        [78, 51],
      ]),
      poly([
        [18, 56],
        [2, 44],
        [4, 68],
      ]),
      ellipse(44, 60, 15, 9),
    ],
  },
  {
    id: "rocket",
    label: "Rocket",
    parts: [
      poly([
        [50, 4],
        [64, 26],
        [64, 66],
        [50, 82],
        [36, 66],
        [36, 26],
      ]),
      poly([
        [36, 50],
        [20, 84],
        [36, 72],
      ]),
      poly([
        [64, 50],
        [80, 84],
        [64, 72],
      ]),
    ],
  },
  {
    id: "car",
    label: "Car",
    parts: [
      poly([
        [8, 62],
        [10, 46],
        [24, 42],
        [34, 28],
        [64, 28],
        [76, 42],
        [90, 46],
        [92, 62],
        [92, 74],
        [8, 74],
      ]),
      circle(28, 74, 10),
      circle(72, 74, 10),
    ],
  },
  {
    id: "house",
    label: "House",
    parts: [
      poly([
        [50, 6],
        [94, 42],
        [86, 42],
        [86, 94],
        [14, 94],
        [14, 42],
        [6, 42],
      ]),
    ],
  },
  {
    id: "tree",
    label: "Tree",
    parts: [
      poly([
        [44, 58],
        [56, 58],
        [58, 96],
        [42, 96],
      ]),
      circle(50, 32, 24),
      circle(32, 50, 18),
      circle(68, 50, 18),
    ],
  },
  {
    id: "apple",
    label: "Apple",
    parts: [
      circle(50, 60, 31),
      poly([
        [47, 30],
        [53, 30],
        [55, 10],
        [50, 8],
      ]),
    ],
  },
  {
    id: "butterfly",
    label: "Butterfly",
    parts: [
      ellipse(31, 36, 19, 15),
      ellipse(69, 36, 19, 15),
      ellipse(35, 64, 14, 12),
      ellipse(65, 64, 14, 12),
      ellipse(50, 50, 5, 22),
    ],
  },
  {
    id: "boat",
    label: "Boat",
    parts: [
      poly([
        [6, 64],
        [94, 64],
        [84, 84],
        [16, 84],
      ]),
      poly([
        [50, 10],
        [50, 66],
        [18, 66],
      ]),
      poly([
        [52, 14],
        [84, 66],
        [52, 66],
      ]),
    ],
  },
  {
    id: "lightning",
    label: "Lightning",
    parts: [
      poly([
        [60, 4],
        [24, 52],
        [45, 52],
        [38, 96],
        [78, 42],
        [55, 42],
      ]),
    ],
  },
  {
    id: "flower",
    label: "Flower",
    parts: [
      ...Array.from({ length: 6 }, (_, index) => {
        const angle = (-90 + index * 60) * (Math.PI / 180);
        return circle(50 + Math.cos(angle) * 16, 38 + Math.sin(angle) * 16, 13);
      }),
      circle(50, 38, 15),
      poly([
        [47, 52],
        [53, 52],
        [55, 96],
        [45, 96],
      ]),
    ],
  },
  {
    id: "dog",
    label: "Dog",
    parts: [
      ellipse(50, 54, 30, 28),
      ellipse(20, 54, 10, 21),
      ellipse(80, 54, 10, 21),
      ellipse(50, 70, 16, 11),
    ],
  },
];

export function findShape(id: string): MazeShape | undefined {
  return MAZE_SHAPES.find((shape) => shape.id === id);
}

function insidePart(part: ShapePart, x: number, y: number): boolean {
  if (part.kind === "ellipse") {
    const dx = (x - part.cx) / part.rx;
    const dy = (y - part.cy) / part.ry;
    return dx * dx + dy * dy <= 1;
  }
  let inside = false;
  const points = part.points;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i]!;
    const [xj, yj] = points[j]!;
    const crosses = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

/** Which cells of a cols x rows grid sit inside the shape. */
export function shapeMask(shape: MazeShape, cols: number, rows: number): boolean[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => {
      const x = ((col + 0.5) / cols) * 100;
      const y = ((row + 0.5) / rows) * 100;
      if (shape.holes?.some((hole) => insidePart(hole, x, y))) return false;
      return shape.parts.some((part) => insidePart(part, x, y));
    })
  );
}

/** A coarser or finer copy of an uploaded mask. */
export function resampleMask(mask: boolean[][], cols: number, rows: number): boolean[][] {
  const height = mask.length;
  const width = mask[0]?.length ?? 0;
  if (width === 0 || height === 0) {
    return Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  }
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => {
      const sourceY = Math.min(height - 1, Math.floor(((row + 0.5) / rows) * height));
      const sourceX = Math.min(width - 1, Math.floor(((col + 0.5) / cols) * width));
      return mask[sourceY]![sourceX] === true;
    })
  );
}

