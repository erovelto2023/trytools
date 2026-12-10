import type { LabShape } from "./types";

/**
 * Dot-to-dot engine: built-in outlines, corner-first dot placement, numbered
 * labels placed outside the shape, and a print-quality check on the result.
 */

export type Point = [number, number];

export type DotShape = {
  id: string;
  label: string;
  level: "easy" | "medium" | "hard";
  points: Point[];
};

export type DotSequence = "numbers" | "letters" | "twos" | "fives" | "tens";
export type DotSizeChoice = "auto" | "small" | "medium" | "large";

export type DotOptions = {
  picture: string;
  count: number;
  sequence: DotSequence;
  dotSize: DotSizeChoice;
  numberSize: DotSizeChoice;
  startMarker: boolean;
  /** A traced outline from an uploaded picture, in its own pixel space. */
  custom?: Point[];
  /** Dots placed by hand, already in the 0–100 box. They replace auto placement. */
  manual?: Point[];
};

export type DotLayout = {
  shape: DotShape;
  points: Point[];
  labels: string[];
  labelSpots: Point[];
  dotRadius: number;
  labelSize: number;
  issues: string[];
  suggestion: number | null;
  warning?: string;
  /** Far the joined line strays from the outline, in the 0–100 box. */
  deviation: number;
  /** Dots needed to show every corner of the picture. */
  shapeNeed: number;
};

const rad = (deg: number) => (deg * Math.PI) / 180;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps = 18): Point[] {
  const points: Point[] = [];
  for (let index = 0; index <= steps; index += 1) {
    const angle = rad(from + ((to - from) * index) / steps);
    points.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
  }
  return points;
}

function starPoints(cx: number, cy: number, outer: number, inner: number, spikes: number, rotation: number): Point[] {
  return Array.from({ length: spikes * 2 }, (_, index) => {
    const angle = rad(rotation + (index * 180) / spikes);
    const radius = index % 2 === 0 ? outer : inner;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as Point;
  });
}

function heartPoints(): Point[] {
  return Array.from({ length: 28 }, (_, index) => {
    const t = (index / 28) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [50 + x * 2.4, 46 - y * 2.4] as Point;
  });
}

function sunPoints(): Point[] {
  return Array.from({ length: 24 }, (_, index) => {
    const angle = rad((index * 360) / 24 - 90);
    const radius = index % 2 === 0 ? 46 : 30;
    return [50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius] as Point;
  });
}

function flowerPoints(): Point[] {
  const points: Point[] = [];
  for (let petal = 0; petal < 8; petal += 1) {
    const from = rad((petal * 360) / 8 - 90);
    const to = rad(((petal + 1) * 360) / 8 - 90);
    points.push([50 + Math.cos(from) * 18, 50 + Math.sin(from) * 18]);
    points.push([50 + Math.cos((from + to) / 2) * 46, 50 + Math.sin((from + to) / 2) * 46]);
  }
  return points;
}

const SHAPES: DotShape[] = [
  { id: "star", label: "Star", level: "easy", points: starPoints(50, 50, 45, 18, 5, -90) },
  { id: "heart", label: "Heart", level: "easy", points: heartPoints() },
  { id: "house", label: "House", level: "easy", points: [[20, 92], [20, 46], [50, 16], [80, 46], [80, 92]] },
  {
    id: "fir",
    label: "Fir tree",
    level: "easy",
    points: [[50, 5], [64, 24], [57, 24], [73, 46], [64, 46], [82, 68], [57, 68], [57, 95], [43, 95], [43, 68], [18, 68], [36, 46], [27, 46], [43, 24], [36, 24]],
  },
  { id: "crown", label: "Crown", level: "easy", points: [[8, 82], [8, 36], [27, 52], [50, 22], [73, 52], [92, 36], [92, 82]] },
  { id: "sun", label: "Sun", level: "easy", points: sunPoints() },
  { id: "flower", label: "Flower", level: "easy", points: flowerPoints() },
  {
    id: "fish",
    label: "Fish",
    level: "easy",
    points: [[92, 48], [80, 36], [62, 30], [44, 30], [28, 36], [16, 44], [6, 30], [10, 50], [6, 70], [16, 56], [28, 63], [44, 69], [62, 69], [80, 63]],
  },
  {
    id: "cloud",
    label: "Cloud",
    level: "easy",
    points: [[14, 74], [7, 66], [9, 55], [17, 47], [19, 37], [29, 29], [41, 29], [48, 21], [60, 19], [70, 25], [78, 33], [88, 39], [92, 50], [89, 61], [80, 69], [68, 73], [54, 75], [38, 77], [24, 77]],
  },
  {
    id: "mushroom",
    label: "Mushroom",
    level: "easy",
    points: [...arc(50, 44, 42, 28, 180, 360, 18), [66, 44], [70, 78], [64, 90], [52, 94], [38, 90], [30, 78], [34, 44]],
  },
  {
    id: "rocket",
    label: "Rocket",
    level: "medium",
    points: [[50, 4], [63, 28], [63, 60], [78, 74], [63, 72], [59, 90], [50, 80], [41, 90], [37, 72], [22, 74], [37, 60], [37, 28]],
  },
  { id: "sailboat", label: "Sailboat", level: "medium", points: [[50, 5], [84, 62], [93, 62], [74, 90], [26, 90], [7, 62], [16, 62]] },
  {
    id: "cup",
    label: "Cup",
    level: "medium",
    points: [[20, 30], [66, 30], [88, 32], [94, 44], [88, 58], [66, 58], [66, 84], [54, 92], [28, 92], [20, 84]],
  },
  {
    id: "cat",
    label: "Cat",
    level: "medium",
    points: [[18, 44], [10, 8], [36, 26], [50, 20], [64, 26], [90, 8], [82, 44], [78, 62], [64, 82], [50, 88], [36, 82], [22, 62]],
  },
  {
    id: "duck",
    label: "Duck",
    level: "medium",
    points: [[10, 44], [6, 37], [15, 33], [27, 33], [31, 21], [41, 13], [53, 15], [59, 25], [57, 36], [67, 44], [79, 54], [83, 66], [79, 78], [65, 86], [43, 86], [25, 78], [15, 64], [12, 52]],
  },
  {
    id: "rabbit",
    label: "Rabbit",
    level: "medium",
    points: [[30, 92], [16, 72], [14, 52], [20, 38], [26, 12], [38, 5], [44, 20], [42, 40], [50, 36], [58, 40], [56, 20], [62, 5], [74, 12], [80, 38], [86, 52], [84, 72], [70, 92], [50, 96]],
  },
  {
    id: "ghost",
    label: "Ghost",
    level: "medium",
    points: [[20, 90], [16, 70], [14, 50], [18, 32], [30, 18], [50, 14], [70, 18], [82, 32], [86, 50], [84, 70], [80, 90], [70, 78], [60, 90], [50, 78], [40, 90], [30, 78]],
  },
  {
    id: "ice-cream",
    label: "Ice cream",
    level: "medium",
    points: [...arc(50, 38, 32, 24, 180, 360, 16), [58, 92], [42, 92]],
  },
  {
    id: "car",
    label: "Car",
    level: "medium",
    points: [[10, 76], [8, 63], [16, 53], [26, 51], [34, 33], [62, 33], [72, 51], [91, 55], [93, 67], [88, 76], [77, 76], [71, 67], [30, 67], [24, 76]],
  },
  {
    id: "penguin",
    label: "Penguin",
    level: "medium",
    points: [[50, 5], [62, 11], [66, 25], [78, 33], [84, 49], [84, 67], [78, 81], [66, 89], [50, 91], [34, 89], [22, 81], [16, 67], [16, 49], [22, 33], [34, 25], [38, 11]],
  },
  {
    id: "butterfly",
    label: "Butterfly",
    level: "hard",
    points: [[50, 26], [62, 17], [78, 9], [88, 15], [86, 31], [76, 41], [88, 49], [88, 65], [78, 77], [60, 75], [50, 63], [40, 75], [22, 77], [12, 65], [12, 49], [24, 41], [14, 31], [12, 15], [22, 9], [38, 17]],
  },
  {
    id: "turtle",
    label: "Turtle",
    level: "hard",
    points: [[12, 58], [8, 46], [18, 36], [34, 30], [50, 28], [66, 32], [76, 38], [84, 40], [94, 46], [90, 56], [80, 58], [82, 70], [68, 68], [62, 60], [44, 60], [38, 70], [24, 68], [28, 58], [18, 62]],
  },
  {
    id: "dolphin",
    label: "Dolphin",
    level: "hard",
    points: [[8, 26], [20, 30], [30, 36], [34, 22], [44, 28], [46, 40], [62, 38], [76, 30], [88, 18], [92, 26], [82, 42], [86, 56], [74, 68], [58, 72], [44, 70], [30, 64], [18, 58], [10, 48], [6, 36]],
  },
  {
    id: "dinosaur",
    label: "Dinosaur",
    level: "hard",
    points: [[6, 68], [18, 62], [26, 48], [34, 44], [40, 28], [46, 14], [58, 10], [66, 18], [64, 28], [56, 32], [54, 42], [62, 50], [78, 52], [86, 60], [84, 74], [76, 82], [66, 82], [64, 70], [52, 66], [48, 76], [40, 84], [28, 82], [26, 68], [16, 72]],
  },
  {
    id: "elephant",
    label: "Elephant",
    level: "hard",
    points: [[10, 62], [10, 44], [20, 32], [36, 26], [54, 26], [68, 30], [76, 24], [84, 30], [86, 42], [80, 50], [82, 64], [76, 78], [66, 80], [62, 70], [56, 62], [44, 62], [40, 74], [30, 80], [20, 76], [16, 68]],
  },
  {
    id: "castle",
    label: "Castle",
    level: "hard",
    points: [[10, 90], [10, 58], [18, 58], [18, 42], [26, 42], [26, 58], [40, 58], [40, 34], [50, 34], [60, 34], [60, 58], [74, 58], [74, 42], [82, 42], [82, 58], [90, 58], [90, 90]],
  },
];

export const DOT_SHAPES = SHAPES;
export const DOT_SEQUENCES: { value: DotSequence; label: string }[] = [
  { value: "numbers", label: "Numbers 1, 2, 3" },
  { value: "letters", label: "Letters A, B, C" },
  { value: "twos", label: "Count by 2s" },
  { value: "fives", label: "Count by 5s" },
  { value: "tens", label: "Count by 10s" },
];
export const DOT_SIZES: { value: DotSizeChoice; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

export function dotShapeFor(id: string): DotShape {
  return SHAPES.find((shape) => shape.id === id) ?? SHAPES[0];
}

/** The option stored in the spec for a traced picture. */
export const UPLOAD_SHAPE_ID = "upload";

function signedArea(loop: Point[]): number {
  let total = 0;
  for (let index = 0; index < loop.length; index += 1) {
    const [x1, y1] = loop[index];
    const [x2, y2] = loop[(index + 1) % loop.length];
    total += x1 * y2 - x2 * y1;
  }
  return total / 2;
}

export function dotSequenceFor(value: string | undefined): DotSequence {
  return DOT_SEQUENCES.some((item) => item.value === value) ? (value as DotSequence) : "numbers";
}

export function dotSizeFor(value: string | undefined): DotSizeChoice {
  return DOT_SIZES.some((item) => item.value === value) ? (value as DotSizeChoice) : "auto";
}

export const MAX_DOTS = 150;
export const MIN_DOTS = 10;

/* ------------------------------------------------------------ geometry */

function normalise(points: Point[], pad = 12): Point[] {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const width = Math.max(...xs) - minX;
  const height = Math.max(...ys) - minY;
  const scale = (100 - pad * 2) / Math.max(width, height || 1);
  const offsetX = pad + (100 - pad * 2 - width * scale) / 2;
  const offsetY = pad + (100 - pad * 2 - height * scale) / 2;
  return points.map(([x, y]) => [offsetX + (x - minX) * scale, offsetY + (y - minY) * scale] as Point);
}

/**
 * Fits extra points with the same scale and centre as a reference shape, so
 * inner details line up with the outline on the sheet.
 */
export function fitWith(reference: Point[], points: Point[], pad = 12): Point[] {
  if (!reference.length || !points.length) return [];
  const xs = reference.map(([x]) => x);
  const ys = reference.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const width = Math.max(...xs) - minX;
  const height = Math.max(...ys) - minY;
  const scale = (100 - pad * 2) / Math.max(width, height || 1);
  const offsetX = pad + (100 - pad * 2 - width * scale) / 2;
  const offsetY = pad + (100 - pad * 2 - height * scale) / 2;
  return points.map(([x, y]) => [offsetX + (x - minX) * scale, offsetY + (y - minY) * scale] as Point);
}

/** Softens small wobbles in a closed loop, so dots follow a clean line. */
function soften(loop: Point[], passes = 2): Point[] {
  let points = loop;
  for (let pass = 0; pass < passes; pass += 1) {
    points = points.map((point, index) => {
      const prev = points[(index - 1 + points.length) % points.length];
      const next = points[(index + 1) % points.length];
      return [prev[0] * 0.25 + point[0] * 0.5 + next[0] * 0.25, prev[1] * 0.25 + point[1] * 0.5 + next[1] * 0.25] as Point;
    });
  }
  return points;
}

function rotateToTop(loop: Point[]): Point[] {
  let best = 0;
  loop.forEach(([, y], index) => {
    if (y < loop[best][1]) best = index;
  });
  return [...loop.slice(best), ...loop.slice(0, best)];
}

function perimeter(loop: Point[]): { lengths: number[]; cumulative: number[]; total: number } {
  const lengths: number[] = [];
  const cumulative: number[] = [0];
  for (let index = 0; index < loop.length; index += 1) {
    const next = loop[(index + 1) % loop.length];
    const length = Math.hypot(next[0] - loop[index][0], next[1] - loop[index][1]);
    lengths.push(length);
    cumulative.push(cumulative[index] + length);
  }
  return { lengths, cumulative, total: cumulative[loop.length] };
}

function pointAt(loop: Point[], lengths: number[], total: number, distance: number): Point {
  let travel = ((distance % total) + total) % total;
  for (let index = 0; index < loop.length; index += 1) {
    if (travel <= lengths[index] || index === loop.length - 1) {
      const ratio = lengths[index] ? travel / lengths[index] : 0;
      const next = loop[(index + 1) % loop.length];
      return [
        loop[index][0] + (next[0] - loop[index][0]) * ratio,
        loop[index][1] + (next[1] - loop[index][1]) * ratio,
      ];
    }
    travel -= lengths[index];
  }
  return loop[0];
}

function segmentDistance(point: Point, start: Point, end: Point): number {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return Math.hypot(point[0] - start[0], point[1] - start[1]);
  const t = clamp(((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / lengthSquared, 0, 1);
  return Math.hypot(point[0] - (start[0] + dx * t), point[1] - (start[1] + dy * t));
}

/** Indices of the corners that carry the outline's shape. */
function cornerIndices(loop: Point[], epsilon: number): number[] {
  const keep = new Set<number>([0]);
  const stack: [number, number][] = [[0, loop.length - 1]];

  while (stack.length) {
    const [start, end] = stack.pop()!;
    let worst = -1;
    let worstDistance = 0;
    for (let index = start + 1; index < end; index += 1) {
      const distance = segmentDistance(loop[index], loop[start], loop[end]);
      if (distance > worstDistance) {
        worstDistance = distance;
        worst = index;
      }
    }
    if (worst !== -1 && worstDistance > epsilon) {
      keep.add(worst);
      stack.push([start, worst], [worst, end]);
    }
  }

  return [...keep].sort((a, b) => a - b);
}

/** Drops the least important corners until the target count fits. */
function trimCorners(loop: Point[], corners: number[], target: number): number[] {
  let kept = [...corners];
  const significance = (index: number) => {
    const at = kept.indexOf(index);
    const prev = kept[(at - 1 + kept.length) % kept.length];
    const next = kept[(at + 1) % kept.length];
    return segmentDistance(loop[index], loop[prev], loop[next]);
  };

  while (kept.length > target) {
    let weakest = kept[0];
    let weakestScore = Number.POSITIVE_INFINITY;
    for (const index of kept) {
      if (index === 0) continue;
      const score = significance(index);
      if (score < weakestScore) {
        weakestScore = score;
        weakest = index;
      }
    }
    kept = kept.filter((index) => index !== weakest);
  }

  return kept;
}

function labelFor(index: number, sequence: DotSequence): string {
  if (sequence === "letters") return String.fromCharCode(65 + (index % 26));
  const step = sequence === "twos" ? 2 : sequence === "fives" ? 5 : sequence === "tens" ? 10 : 1;
  return String((index + 1) * step);
}

function digitCount(labels: string[]): number {
  return Math.max(...labels.map((label) => label.length));
}

function pointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const cross = yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi || 1e-9) + xi;
    if (cross) inside = !inside;
  }
  return inside;
}

function segmentsCross(a1: Point, a2: Point, b1: Point, b2: Point): boolean {
  const direction = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = direction(b1, b2, a1);
  const d2 = direction(b1, b2, a2);
  const d3 = direction(a1, a2, b1);
  const d4 = direction(a1, a2, b2);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/* --------------------------------------------------------------- layout */

type LabelBox = { x: number; y: number; w: number; h: number };

function overlaps(a: LabelBox, b: LabelBox, pad = 0.15): boolean {
  return a.x - pad < b.x + b.w && b.x - pad < a.x + a.w && a.y - pad < b.y + b.h && b.y - pad < a.y + a.h;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function buildGeometry(options: DotOptions): DotLayout {
  const shape: DotShape =
    options.custom && options.custom.length >= 4
      ? { id: UPLOAD_SHAPE_ID, label: "Your picture", level: "medium", points: options.custom }
      : dotShapeFor(options.picture);
  const normalised = normalise(shape.points);
  const ordered = rotateToTop(signedArea(normalised) < 0 ? [...normalised].reverse() : normalised);
  const fromPicture = Boolean(options.custom && options.custom.length >= 4);
  // A traced picture carries small bumps from the pen line. A light soften
  // lets fewer dots follow a clean outline.
  const loop = fromPicture ? soften(ordered) : ordered;
  const { lengths, cumulative, total } = perimeter(loop);
  const diagonal = Math.hypot(100, 100);

  const manual = options.manual && options.manual.length >= 3 ? options.manual : null;

  const sequence = options.sequence;
  const requested = Math.round(options.count) || 24;
  const limit = sequence === "letters" ? 26 : MAX_DOTS;
  const count = clamp(requested, MIN_DOTS, Math.min(MAX_DOTS, limit));

  const corners = cornerIndices(loop, diagonal * 0.012);
  let positions: number[];

  if (fromPicture) {
    // A traced picture has many small bumps. Even spacing keeps the outline
    // smooth with few dots. A dot moves onto a real corner (an ear tip or a
    // paw) only when that corner sits close to it.
    const step = total / count;
    const strong = cornerIndices(loop, Math.max(diagonal * 0.03, step * 0.22));
    positions = Array.from({ length: count }, (_, index) => index * step).map((distance) => {
      let best = distance;
      let bestGap = step * 0.3;
      for (const index of strong) {
        const raw = Math.abs(cumulative[index] - distance);
        const gap = Math.min(raw, total - raw);
        if (gap < bestGap) {
          bestGap = gap;
          best = cumulative[index];
        }
      }
      return best;
    });
    positions.sort((a, b) => a - b);
  } else {
    let chosen = corners;
    if (corners.length > count) {
      chosen = trimCorners(loop, corners, count);
    }
    positions = chosen.map((index) => cumulative[index]);
    positions.sort((a, b) => a - b);
  }

  let guard = 0;
  while (positions.length < count && guard < 1000) {
    guard += 1;
    let gapStart = 0;
    let gapSize = 0;
    for (let index = 0; index < positions.length; index += 1) {
      const next = index === positions.length - 1 ? positions[0] + total : positions[index + 1];
      const size = next - positions[index];
      if (size > gapSize) {
        gapSize = size;
        gapStart = positions[index];
      }
    }
    const middle = (gapStart + gapSize / 2) % total;
    positions.push(middle);
    positions.sort((a, b) => a - b);
  }

  const digits = digitCount(Array.from({ length: Math.max(count, manual?.length ?? 0) }, (_, index) => labelFor(index, sequence)));
  const spacing = manual ? median(manual.map((point, index) => { const next = manual[(index + 1) % manual.length]; return Math.hypot(next[0] - point[0], next[1] - point[1]); })) : total / count;
  const dotRadius =
    options.dotSize === "small" ? 1.6 : options.dotSize === "medium" ? 2.3 : options.dotSize === "large" ? 3 : clamp(spacing * 0.17, 1.3, 2.2);
  const labelBase =
    options.numberSize === "small" ? 1.8 : options.numberSize === "medium" ? 2.3 : options.numberSize === "large" ? 3 : clamp(spacing * 0.42, 1.7, 2.6);
  const labelSize = labelBase * Math.sqrt(2 / Math.max(2, digits));

  // Keep a minimum gap so the numbers have room and no two dots crowd.
  const labelWidth = (text: string) => text.length * labelSize * 0.56;
  const minGap = Math.max(dotRadius * 2.4, labelWidth("8".repeat(digits)) * 1.05 + dotRadius);
  const edge = 0.15;

  const slot = (index: number, shift: number) => {
    const previous = index === 0 ? positions[positions.length - 1] - total : positions[index - 1];
    const next = index === positions.length - 1 ? positions[0] + total : positions[index + 1];
    const value = clamp(positions[index] + shift, previous + edge, next - edge);
    positions[index] = (value + total) % total;
  };

  for (let round = 0; round < 14; round += 1) {
    let moved = false;
    for (let first = 0; first < positions.length; first += 1) {
      for (let second = first + 2; second < positions.length; second += 1) {
        if (first === 0 && second === positions.length - 1) continue;
        const a = pointAt(loop, lengths, total, positions[first]);
        const b = pointAt(loop, lengths, total, positions[second]);
        const distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (distance >= minGap) continue;
        const push = Math.min((minGap - distance) * 0.45, spacing * 0.4);
        slot(first, -push);
        slot(second, push);
        moved = true;
      }
    }
    if (!moved) break;
  }

  positions = [...positions].sort((a, b) => a - b);
  const points = manual ? manual.map(([x, y]) => [x, y] as Point) : positions.map((distance) => pointAt(loop, lengths, total, distance));
  const labels = points.map((_, index) => labelFor(index, sequence));

  // Place each number outside the outline, near its own dot and clear of others.
  const labelSpots: Point[] = [];
  const boxes: LabelBox[] = [];
  const issues: string[] = [];
  let overlapCount = 0;

  points.forEach((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length];
    const next = points[(index + 1) % points.length];
    const tangentX = next[0] - previous[0];
    const tangentY = next[1] - previous[1];
    const tangentLength = Math.hypot(tangentX, tangentY) || 1;
    let normalX = tangentY / tangentLength;
    let normalY = -tangentX / tangentLength;

    const probe = [point[0] + normalX * (dotRadius + 2), point[1] + normalY * (dotRadius + 2)] as Point;
    if (pointInPolygon(probe, loop)) {
      normalX = -normalX;
      normalY = -normalY;
    }

    const width = labelWidth(labels[index]);
    const height = labelSize * 1.15;
    const base = dotRadius + labelSize * 0.95;

    let best: { spot: Point; box: LabelBox; score: number } | null = null;
    for (const side of [1, -1]) {
      for (const distanceFactor of [1, 1.3, 1.7]) {
        for (const turn of [0, -22, 22, -44, 44, -66, 66]) {
          const angle = rad(turn);
          const nx = side * (normalX * Math.cos(angle) - normalY * Math.sin(angle));
          const ny = side * (normalX * Math.sin(angle) + normalY * Math.cos(angle));
          const spot: Point = [point[0] + nx * base * distanceFactor, point[1] + ny * base * distanceFactor];
          if (spot[0] < width / 2 + 1 || spot[0] > 99 - width / 2 || spot[1] < height / 2 + 1 || spot[1] > 99 - height / 2) continue;
          const box: LabelBox = { x: spot[0] - width / 2, y: spot[1] - height / 2, w: width, h: height };
          if (pointInPolygon(spot, loop)) continue;
          if (boxes.some((placed) => overlaps(placed, box))) continue;

          const own = Math.hypot(spot[0] - point[0], spot[1] - point[1]);
          let nearestOther = Number.POSITIVE_INFINITY;
          let onADot = false;
          points.forEach((other, otherIndex) => {
            if (otherIndex === index) return;
            const gap = Math.hypot(spot[0] - other[0], spot[1] - other[1]);
            nearestOther = Math.min(nearestOther, gap);
            if (gap < dotRadius + Math.max(width, height) * 0.6) onADot = true;
          });
          if (onADot || nearestOther < own * 0.9) continue;

          // Keep the number close to its own dot, as the canvas does.
          const score = -own - Math.abs(turn) * 0.02 + Math.min(nearestOther, 14) * 0.04;
          if (!best || score > best.score) best = { spot, box, score };
        }
      }
    }

    if (!best) {
      overlapCount += 1;
      const spot: Point = [point[0] + normalX * base, point[1] + normalY * base];
      const box: LabelBox = { x: spot[0] - width / 2, y: spot[1] - height / 2, w: width, h: height };
      labelSpots.push(spot);
      boxes.push(box);
      return;
    }

    labelSpots.push(best.spot);
    boxes.push(best.box);
  });

  // Sheet check: the failures a printed sheet actually shows.
  const adjacentGaps = points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    return Math.hypot(next[0] - point[0], next[1] - point[1]);
  });
  const typicalGap = median(adjacentGaps);

  // Only pairs that are far apart in the sequence can really confuse a solver.
  const sequenceGap = (a: number, b: number) => Math.min(Math.abs(a - b), points.length - Math.abs(a - b));
  let mixUp: [number, number] | null = null;
  for (let first = 0; first < points.length && !mixUp; first += 1) {
    for (let second = first + 3; second < points.length; second += 1) {
      if (sequenceGap(first, second) < 3) continue;
      const a = points[first];
      const b = points[second];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < typicalGap * 0.7) {
        mixUp = [first, second];
        break;
      }
    }
  }
  if (mixUp) issues.push(`dots ${labels[mixUp[0]]} and ${labels[mixUp[1]]} sit too close`);

  let ambiguous = false;
  labelSpots.forEach((spot, index) => {
    const own = Math.hypot(spot[0] - points[index][0], spot[1] - points[index][1]);
    points.forEach((other, otherIndex) => {
      if (otherIndex === index) return;
      // A number sits right against its own dot, so only flag it when another
      // dot is much closer than its own.
      if (Math.hypot(spot[0] - other[0], spot[1] - other[1]) < own * 0.6) ambiguous = true;
    });
  });
  if (ambiguous) issues.push("some numbers sit closer to another dot");

  let crossing = false;
  for (let first = 0; first < points.length && !crossing; first += 1) {
    const a1 = points[first];
    const a2 = points[(first + 1) % points.length];
    for (let second = first + 2; second < points.length; second += 1) {
      if (first === 0 && second === points.length - 1) continue;
      if (segmentsCross(a1, a2, points[second], points[(second + 1) % points.length])) {
        crossing = true;
        break;
      }
    }
  }
  if (crossing) issues.push("the line crosses itself");

  if (overlapCount) issues.push(overlapCount === 1 ? "1 number has no clear space" : `${overlapCount} numbers have no clear space`);

  // A rough picture: the joined line strays from the outline, so parts of the
  // picture are lost.
  const deviation = outlineDeviation(loop, points);
  if (deviation > 6) issues.push("the dots miss parts of the picture");

  // Each corner of the picture needs its own dot, or the joined line rounds it
  // off and the picture stops reading like the original.
  const cornerNeed = cornerIndices(loop, 4).length;
  if (cornerNeed > points.length + 2) issues.push("the dots skip corners of the picture");

  return {
    shape,
    points,
    labels,
    labelSpots,
    dotRadius,
    labelSize,
    issues: issues.slice(0, 3),
    suggestion: null,
    deviation,
    shapeNeed: cornerNeed,
  };
}

/** Far the dot path strays from the outline, at its worst point. */
function outlineDeviation(loop: Point[], points: Point[]): number {
  if (points.length < 3) return Number.POSITIVE_INFINITY;
  let worst = 0;
  for (const point of loop) {
    let nearest = Number.POSITIVE_INFINITY;
    for (let index = 0; index < points.length; index += 1) {
      nearest = Math.min(nearest, segmentDistance(point, points[index], points[(index + 1) % points.length]));
      if (nearest < worst) break;
    }
    worst = Math.max(worst, nearest);
  }
  return worst;
}

function attemptsFor(count: number, limit: number): number[] {
  const steps = [4, 8, 12, 16, 24, 32, 44, 60];
  const options: number[] = [];
  for (const step of steps) {
    if (count - step >= MIN_DOTS) options.push(count - step);
    if (count + step <= Math.min(MAX_DOTS, limit)) options.push(count + step);
  }
  return options;
}

/** Builds the sheet, runs the check, and suggests a count that passes. */
export function planDots(options: DotOptions): DotLayout {
  const requested = Math.round(options.count) || 24;
  const limitForSequence = options.sequence === "letters" ? 26 : MAX_DOTS;
  const start = clamp(requested, MIN_DOTS, limitForSequence);
  const layout = buildGeometry({ ...options, count: start });
  const letterNote =
    options.sequence === "letters" && requested > 26 ? "Letters stop at Z, so this sheet uses 26 dots." : "";

  if (!layout.issues.length) return letterNote ? { ...layout, warning: letterNote } : layout;

  // Hand-placed dots stay where the person put them, so only point at the fix.
  if (options.manual && options.manual.length >= 3) {
    return {
      ...layout,
      warning: `This sheet has a problem: ${layout.issues.join("; ")}. Move or remove a dot. ${letterNote}`.trim(),
    };
  }

  // Look near the count the user asked for, and at the count the picture needs.
  const wanted = clamp(layout.shapeNeed, MIN_DOTS, limitForSequence);
  const candidates = [...new Set([...attemptsFor(start, limitForSequence), ...attemptsFor(wanted, limitForSequence), wanted])]
    .filter((candidate) => candidate >= MIN_DOTS && candidate <= limitForSequence && candidate !== start)
    .sort((a, b) => (a >= start ? a - start : 1000 + (start - a)) - (b >= start ? b - start : 1000 + (start - b)));

  for (const candidate of candidates) {
    const attempt = buildGeometry({ ...options, count: candidate });
    if (!attempt.issues.length) {
      return {
        ...layout,
        suggestion: candidate,
        warning: `This sheet has a problem: ${layout.issues.join("; ")}. Try ${candidate} dots. ${letterNote}`.trim(),
      };
    }
  }

  return {
    ...layout,
    warning: `This sheet has a problem: ${layout.issues.join("; ")}. Try more dots or a simpler picture. ${letterNote}`.trim(),
  };
}

/* -------------------------------------------------------------- drawing */

export function dotsPuzzleShapes(layout: DotLayout, startMarker: boolean): LabShape[] {
  const shapes: LabShape[] = [];

  if (startMarker && layout.points.length) {
    const [x, y] = layout.points[0];
    const outer = Math.max(layout.dotRadius * 1.5, layout.labelSize * 1.05);
    shapes.push({
      kind: "polygon",
      points: starPoints(x, y, outer, outer * 0.48, 5, -90),
      fill: "white",
      stroke: "accent",
      width: 0.7,
    });
  }

  layout.points.forEach(([x, y]) => {
    shapes.push({ kind: "circle", cx: x, cy: y, r: layout.dotRadius, fill: "white", stroke: "ink", width: 0.7 });
  });

  layout.points.forEach((_, index) => {
    const [x, y] = layout.labelSpots[index];
    shapes.push({
      kind: "text",
      x,
      y,
      text: layout.labels[index],
      size: layout.labelSize,
      tone: "ink",
      align: "center",
      bold: false,
    });
  });

  return shapes;
}

export function dotsAnswerShapes(layout: DotLayout): LabShape[] {
  return [
    { kind: "polygon", points: layout.points, fill: "none", stroke: "accent", width: 1.4 },
    {
      kind: "text",
      x: 50,
      y: 96,
      text: layout.shape.id === UPLOAD_SHAPE_ID ? "Finished picture: your picture" : `Finished picture: ${layout.shape.label}`,
      size: 3.6,
      tone: "ink",
      align: "center",
      bold: true,
    },
  ];
}

/** Sentence for the puzzle sheet, e.g. "Join 1 → 2 → 3 … and finish back at 1." */
export function dotsInstruction(sequence: DotSequence): string {
  if (sequence === "letters") return "Join A → B → C … and finish back at A.";
  if (sequence === "twos") return "Join 2 → 4 → 6 … and finish back at 2.";
  if (sequence === "fives") return "Join 5 → 10 → 15 … and finish back at 5.";
  if (sequence === "tens") return "Join 10 → 20 → 30 … and finish back at 10.";
  return "Join 1 → 2 → 3 … and finish back at 1.";
}
