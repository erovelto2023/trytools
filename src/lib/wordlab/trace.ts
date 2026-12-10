/**
 * Turns an uploaded picture into one ordered outline in the browser.
 * Nothing is uploaded: the file is drawn to a canvas, split into subject and
 * background, then its outer edge is traced and smoothed.
 */

export type TracePoint = [number, number];

export type TraceResult = {
  points: TracePoint[];
  width: number;
  height: number;
  /** Inner parts of a line drawing, such as a face. They draw on the sheet. */
  details?: TracePoint[][];
  /** White areas inside those parts, such as the middle of a tongue. */
  holes?: TracePoint[][];
};

export type StoredTrace = { points: TracePoint[]; details?: TracePoint[][]; holes?: TracePoint[][] };

const MAX_SIDE = 900;

async function loadPixels(file: File): Promise<{ width: number; height: number; data: Uint8ClampedArray }> {
  if (!file.type.startsWith("image/")) throw new Error("That file is not a picture. Choose a JPG, PNG or WebP image.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That picture could not be opened. Try a JPG or PNG file.");
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Your browser could not read that picture.");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const { data } = context.getImageData(0, 0, width, height);
  return { width, height, data };
}

function otsu(values: Uint8Array): number {
  const histogram = new Array<number>(256).fill(0);
  values.forEach((value) => {
    histogram[value] += 1;
  });

  const total = values.length;
  let sum = 0;
  for (let value = 0; value < 256; value += 1) sum += value * histogram[value];

  let sumBack = 0;
  let weightBack = 0;
  let best = -1;
  let threshold = 127;

  for (let value = 0; value < 256; value += 1) {
    weightBack += histogram[value];
    if (!weightBack) continue;
    const weightFront = total - weightBack;
    if (!weightFront) break;
    sumBack += value * histogram[value];
    const meanBack = sumBack / weightBack;
    const meanFront = (sum - sumBack) / weightFront;
    const between = weightBack * weightFront * (meanBack - meanFront) ** 2;
    if (between > best) {
      best = between;
      threshold = value;
    }
  }

  return threshold;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** Grows a mask by one pixel in every direction. */
function dilate(mask: Uint8Array, width: number, height: number): Uint8Array {
  const result = new Uint8Array(mask.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (!mask[index]) continue;
      result[index] = 1;
      if (x > 0) result[index - 1] = 1;
      if (x < width - 1) result[index + 1] = 1;
      if (y > 0) result[index - width] = 1;
      if (y < height - 1) result[index + width] = 1;
    }
  }
  return result;
}

/** Shrinks a mask by one pixel in every direction. */
function erode(mask: Uint8Array, width: number, height: number): Uint8Array {
  const result = new Uint8Array(mask.length);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = y * width + x;
      if (!mask[index]) continue;
      if (mask[index - 1] && mask[index + 1] && mask[index - width] && mask[index + width]) result[index] = 1;
    }
  }
  return result;
}

/** Background is everything the edge can reach without crossing the cut. */
function floodBackground(distances: Uint8Array, width: number, height: number, threshold: number): Uint8Array {
  const background = new Uint8Array(width * height);
  const stack: number[] = [];
  const push = (index: number) => {
    if (background[index] || distances[index] > threshold) return;
    background[index] = 1;
    stack.push(index);
  };

  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }

  while (stack.length) {
    const index = stack.pop()!;
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0) push(index - 1);
    if (x < width - 1) push(index + 1);
    if (y > 0) push(index - width);
    if (y < height - 1) push(index + width);
  }

  return background;
}

function buildMask(width: number, height: number, data: Uint8ClampedArray, sensitivity: number): Uint8Array {
  const border: number[] = [];
  const borderAlphas: number[] = [];

  for (let x = 0; x < width; x += 1) {
    for (const y of [0, height - 1]) {
      const at = (y * width + x) * 4;
      border.push(at);
      borderAlphas.push(data[at + 3]);
    }
  }
  for (let y = 0; y < height; y += 1) {
    for (const x of [0, width - 1]) {
      const at = (y * width + x) * 4;
      border.push(at);
      borderAlphas.push(data[at + 3]);
    }
  }

  const transparentEdges = borderAlphas.filter((alpha) => alpha < 32).length > borderAlphas.length * 0.5;

  if (transparentEdges) {
    const silhouette = new Uint8Array(width * height);
    for (let index = 0; index < silhouette.length; index += 1) silhouette[index] = data[index * 4 + 3] > 128 ? 1 : 0;
    return guardSilhouette(largestComponent(fillHoles(silhouette, width, height), width, height), width, height);
  }

  // How far each pixel sits from the colour around the edge of the picture.
  const red = median(border.map((at) => data[at]));
  const green = median(border.map((at) => data[at + 1]));
  const blue = median(border.map((at) => data[at + 2]));

  const distances = new Uint8Array(width * height);
  for (let index = 0; index < distances.length; index += 1) {
    const at = index * 4;
    const dr = data[at] - red;
    const dg = data[at + 1] - green;
    const db = data[at + 2] - blue;
    distances[index] = Math.min(255, Math.round(Math.sqrt((dr * dr + dg * dg + db * db) / 3)));
  }

  // A shadow is lighter than the subject, so the cut sits above the background
  // noise. The shape-detection setting moves it when a picture is tricky.
  let threshold = Math.min(235, Math.round(otsu(distances) * sensitivity + 6));

  // A cut that is too strict breaks the shape into spikes. Step the cut back
  // until the outline is simple again.
  let best: Uint8Array | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const mask = largestComponent(fillHoles(cutSilhouette(distances, width, height, threshold), width, height), width, height);
    const score = roughness(traceContour(mask, width, height));
    if (score < bestScore) {
      bestScore = score;
      best = mask;
    }
    if (score <= 8) break;
    threshold = Math.max(8, Math.round(threshold * 0.82));
  }

  return guardSilhouette(best!, width, height);
}

/** Keeps the subject pixels that the edge cannot reach, then fills the inside. */
function cutSilhouette(distances: Uint8Array, width: number, height: number, threshold: number): Uint8Array {
  const subject = new Uint8Array(width * height);
  for (let index = 0; index < subject.length; index += 1) subject[index] = distances[index] > threshold ? 1 : 0;

  // Close hairline gaps, such as the thin joint at the tip of a drawn roof, so
  // the background flood cannot slip inside the shape.
  const closed = erode(dilate(dilate(subject, width, height), width, height), width, height);
  const background = floodBackground(closed, width, height, 0);
  const silhouette = new Uint8Array(width * height);
  for (let index = 0; index < silhouette.length; index += 1) silhouette[index] = background[index] ? 0 : 1;
  return silhouette;
}

/** Perimeter over the square root of area: a clean outline stays near 4. */
function roughness(points: TracePoint[]): number {
  if (points.length < 4) return Number.POSITIVE_INFINITY;
  let perimeter = 0;
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    perimeter += Math.hypot(next[0] - current[0], next[1] - current[1]);
    area += current[0] * next[1] - next[0] * current[1];
  }
  area = Math.abs(area) / 2;
  return area > 0 ? perimeter / Math.sqrt(area) : Number.POSITIVE_INFINITY;
}

/** Marks enclosed background areas as part of the shape, so outlines fill in. */
function fillHoles(mask: Uint8Array, width: number, height: number): Uint8Array {
  const outside = new Uint8Array(mask.length);
  const stack: number[] = [];
  const push = (index: number) => {
    if (outside[index] || mask[index]) return;
    outside[index] = 1;
    stack.push(index);
  };

  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }

  while (stack.length) {
    const index = stack.pop()!;
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0) push(index - 1);
    if (x < width - 1) push(index + 1);
    if (y > 0) push(index - width);
    if (y < height - 1) push(index + width);
  }

  const filled = new Uint8Array(mask.length);
  for (let index = 0; index < filled.length; index += 1) filled[index] = mask[index] || !outside[index] ? 1 : 0;
  return filled;
}

function guardSilhouette(mask: Uint8Array, width: number, height: number): Uint8Array {
  let count = 0;
  mask.forEach((value) => {
    count += value;
  });

  if (count < width * height * 0.004) {
    throw new Error("No clear shape found. Use a picture with one subject and a plain background.");
  }
  if (count > width * height * 0.95) {
    throw new Error("The shape fills almost the whole picture. Crop it, or use a plain background.");
  }

  return mask;
}

/** Keeps only the biggest joined shape, so specks and frames drop out. */
function largestComponent(mask: Uint8Array, width: number, height: number): Uint8Array {
  const seen = new Uint8Array(mask.length);
  const result = new Uint8Array(mask.length);
  const stack: number[] = [];
  const found: number[] = [];
  let best: number[] = [];

  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || seen[start]) continue;
    stack.length = 0;
    found.length = 0;
    stack.push(start);
    seen[start] = 1;

    while (stack.length) {
      const index = stack.pop()!;
      found.push(index);
      const x = index % width;
      const y = (index - x) / width;
      const neighbours = [x > 0 ? index - 1 : -1, x < width - 1 ? index + 1 : -1, y > 0 ? index - width : -1, y < height - 1 ? index + width : -1];
      for (const next of neighbours) {
        if (next < 0 || seen[next] || !mask[next]) continue;
        seen[next] = 1;
        stack.push(next);
      }
    }

    if (found.length > best.length) best = [...found];
  }

  best.forEach((index) => {
    result[index] = 1;
  });
  return best.length ? result : mask;
}

function traceContour(mask: Uint8Array, width: number, height: number): TracePoint[] {
  let start = -1;
  for (let index = 0; index < mask.length; index += 1) {
    if (mask[index]) {
      start = index;
      break;
    }
  }
  if (start < 0) return [];

  const directions: TracePoint[] = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;

  let current: TracePoint = [start % width, Math.floor(start / width)];
  let backtrack: TracePoint = [current[0] - 1, current[1]];
  const contour: TracePoint[] = [];
  const limit = width * height * 4;

  for (let guard = 0; guard < limit; guard += 1) {
    contour.push(current);
    let from = directions.findIndex(([dx, dy]) => current[0] + dx === backtrack[0] && current[1] + dy === backtrack[1]);
    if (from < 0) from = 0;

    let moved = false;
    for (let step = 1; step <= 8; step += 1) {
      const direction = directions[(from + step) % 8];
      const next: TracePoint = [current[0] + direction[0], current[1] + direction[1]];
      if (inside(next[0], next[1])) {
        const before = directions[(from + step - 1) % 8];
        backtrack = [current[0] + before[0], current[1] + before[1]];
        current = next;
        moved = true;
        break;
      }
    }

    if (!moved) break;
    if (contour.length > 3 && current[0] === contour[0][0] && current[1] === contour[0][1]) break;
  }

  return contour;
}

function simplify(points: TracePoint[], epsilon: number): TracePoint[] {
  if (points.length < 3) return points;

  const first = points[0];
  const last = points[points.length - 1];
  let worst = 0;
  let worstDistance = 0;

  for (let index = 1; index < points.length - 1; index += 1) {
    const [x, y] = points[index];
    const dx = last[0] - first[0];
    const dy = last[1] - first[1];
    const length = Math.hypot(dx, dy) || 1;
    const distance = Math.abs(dy * x - dx * y + last[0] * first[1] - last[1] * first[0]) / length;
    if (distance > worstDistance) {
      worstDistance = distance;
      worst = index;
    }
  }

  if (worstDistance <= epsilon) return [first, last];

  return [...simplify(points.slice(0, worst + 1), epsilon).slice(0, -1), ...simplify(points.slice(worst), epsilon)];
}

/** Simplifies a closed loop: the seam is split so both halves keep their shape. */
function simplifyClosed(points: TracePoint[], epsilon: number): TracePoint[] {
  const clean = [...points];
  if (clean.length > 1) {
    const first = clean[0];
    const last = clean[clean.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) clean.pop();
  }
  if (clean.length < 4) return clean;

  let far = 0;
  let farDistance = -1;
  clean.forEach(([x, y], index) => {
    const distance = Math.hypot(x - clean[0][0], y - clean[0][1]);
    if (distance > farDistance) {
      farDistance = distance;
      far = index;
    }
  });

  const head = simplify(clean.slice(0, far + 1), epsilon);
  const tail = simplify([...clean.slice(far), clean[0]], epsilon);
  return [...head.slice(0, -1), ...tail.slice(0, -1)];
}

/** Adds points along long edges, so smoothing cannot cut a sharp corner off. */
function subdivide(points: TracePoint[], maxEdge: number): TracePoint[] {
  const result: TracePoint[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    result.push(current);
    const length = Math.hypot(next[0] - current[0], next[1] - current[1]);
    const steps = Math.min(40, Math.floor(length / maxEdge));
    for (let step = 1; step < steps; step += 1) {
      const t = step / steps;
      result.push([current[0] + (next[0] - current[0]) * t, current[1] + (next[1] - current[1]) * t]);
    }
  }
  return result;
}

function smooth(points: TracePoint[]): TracePoint[] {
  if (points.length < 4) return points;
  const result: TracePoint[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    result.push([current[0] * 0.75 + next[0] * 0.25, current[1] * 0.75 + next[1] * 0.25]);
    result.push([current[0] * 0.25 + next[0] * 0.75, current[1] * 0.25 + next[1] * 0.75]);
  }
  return result;
}

/**
 * Finds the inner marks of a line drawing: eyes, a nose, a mouth, a collar and
 * the lines inside the ears. It looks only at the area safely inside the
 * outline, so the outline stroke itself is left out. Each mark comes back as
 * one filled outline, ready to print.
 */
function lineDetails(
  width: number,
  height: number,
  data: Uint8ClampedArray,
  silhouette: Uint8Array
): { marks: TracePoint[][]; holes: TracePoint[][] } {
  // Shrink the shape a little, so the dark outline stroke falls away.
  const step = Math.max(3, Math.round(Math.max(width, height) * 0.02));
  let inner = silhouette;
  for (let run = 0; run < step; run += 1) inner = erode(inner, width, height);

  const dark = new Uint8Array(width * height);
  let darkCount = 0;
  for (let index = 0; index < dark.length; index += 1) {
    if (!inner[index]) continue;
    const at = index * 4;
    const alpha = data[at + 3];
    if (alpha < 100) continue;
    const isDark = data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11 < 110;
    if (!isDark) continue;
    dark[index] = 1;
    darkCount += 1;
  }

  // Only a line drawing has a few dark pixels inside the shape. A photo has
  // many, or almost none.
  const share = darkCount / dark.length;
  if (share < 0.0004 || share > 0.16) return { marks: [], holes: [] };

  const seen = new Uint8Array(dark.length);
  const parts: number[][] = [];
  const stack: number[] = [];
  for (let start = 0; start < dark.length; start += 1) {
    if (!dark[start] || seen[start]) continue;
    stack.length = 0;
    const part: number[] = [];
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const index = stack.pop()!;
      part.push(index);
      const x = index % width;
      const y = (index - x) / width;
      const neighbours = [x > 0 ? index - 1 : -1, x < width - 1 ? index + 1 : -1, y > 0 ? index - width : -1, y < height - 1 ? index + width : -1];
      for (const next of neighbours) {
        if (next < 0 || seen[next] || !dark[next]) continue;
        seen[next] = 1;
        stack.push(next);
      }
    }
    parts.push(part);
  }

  if (!parts.length) return { marks: [], holes: [] };
  parts.sort((a, b) => b.length - a.length);

  const smallest = Math.max(10, width * height * 0.0004);
  const marks: TracePoint[][] = [];
  const holes: TracePoint[][] = [];
  const epsilon = Math.max(0.8, Math.max(width, height) * 0.0016);

  for (const part of parts) {
    if (part.length < smallest) break;
    const mask = new Uint8Array(dark.length);
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    part.forEach((index) => {
      mask[index] = 1;
      const x = index % width;
      const y = (index - x) / width;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    });
    const raw = traceContour(mask, width, height);
    if (raw.length < 6) continue;
    const points = simplifyClosed(raw, epsilon);
    if (points.length < 3) continue;
    marks.push(points);

    // White areas inside a mark, such as the middle of a tongue, stay white.
    const holeMask = enclosedArea(mask, width, height, minX, minY, maxX, maxY);
    if (holeMask) {
      const holeRaw = traceContour(holeMask, width, height);
      if (holeRaw.length >= 6) {
        const holePoints = simplifyClosed(holeRaw, epsilon);
        if (holePoints.length >= 3 && holePoints.length <= 80) holes.push(holePoints);
      }
    }

    if (marks.length >= 40) break;
  }

  return { marks, holes };
}

/** The white area that a dark mark surrounds, or null when it has none. */
function enclosedArea(mask: Uint8Array, width: number, height: number, minX: number, minY: number, maxX: number, maxY: number): Uint8Array | null {
  const left = Math.max(0, minX - 1);
  const right = Math.min(width - 1, maxX + 1);
  const top = Math.max(0, minY - 1);
  const bottom = Math.min(height - 1, maxY + 1);
  const reach = new Uint8Array(width * height);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    if (x < left || x > right || y < top || y > bottom) return;
    const index = y * width + x;
    if (reach[index] || mask[index]) return;
    reach[index] = 1;
    stack.push(index);
  };

  for (let x = left; x <= right; x += 1) {
    push(x, top);
    push(x, bottom);
  }
  for (let y = top; y <= bottom; y += 1) {
    push(left, y);
    push(right, y);
  }

  while (stack.length) {
    const index = stack.pop()!;
    const x = index % width;
    const y = (index - x) / width;
    push(x - 1, y);
    push(x + 1, y);
    push(x, y - 1);
    push(x, y + 1);
  }

  const hole = new Uint8Array(width * height);
  let count = 0;
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const index = y * width + x;
      if (mask[index] || reach[index]) continue;
      hole[index] = 1;
      count += 1;
    }
  }

  return count >= 8 ? hole : null;
}

/** Traces the outer edge of the biggest subject and returns it as one loop. */
export async function traceImage(file: File, options: { sensitivity?: number } = {}): Promise<TraceResult> {
  const { width, height, data } = await loadPixels(file);
  const mask = buildMask(width, height, data, options.sensitivity ?? 1.35);
  const raw = traceContour(mask, width, height);

  if (raw.length < 12) throw new Error("No clear outline found. Try a picture with a strong, simple shape.");

  let points = simplifyClosed(raw, Math.max(1.2, Math.max(width, height) * 0.004));
  points = smooth(subdivide(points, Math.max(8, Math.max(width, height) / 60)));

  let epsilon = 2.5;
  while (points.length > 260) {
    points = simplifyClosed(points, epsilon);
    epsilon *= 1.75;
  }

  if (points.length > 1 && points[0][0] === points[points.length - 1][0] && points[0][1] === points[points.length - 1][1]) {
    points = points.slice(0, -1);
  }

  const found = lineDetails(width, height, data, mask);
  const round = (mark: TracePoint[]) => mark.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as TracePoint);
  const details = found.marks.map(round);
  const holes = found.holes.map(round);

  return {
    points: points.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]),
    width,
    height,
    ...(details.length ? { details } : {}),
    ...(holes.length ? { holes } : {}),
  };
}

export function encodeTrace(trace: TraceResult): string {
  return JSON.stringify({
    points: trace.points,
    ...(trace.details?.length ? { details: trace.details } : {}),
    ...(trace.holes?.length ? { holes: trace.holes } : {}),
  });
}

export function decodeTrace(value: string | undefined): TraceResult | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as StoredTrace;
    if (!Array.isArray(parsed.points) || parsed.points.length < 4 || parsed.points.length > 4000) return null;
    const points = parsed.points.filter(
      (point): point is TracePoint => Array.isArray(point) && point.length === 2 && Number.isFinite(point[0]) && Number.isFinite(point[1])
    );
    const readMarks = (value: unknown, cap: number) =>
      Array.isArray(value)
        ? value
            .slice(0, cap)
            .map((mark) =>
              Array.isArray(mark)
                ? mark.filter(
                    (point): point is TracePoint =>
                      Array.isArray(point) && point.length === 2 && Number.isFinite(point[0]) && Number.isFinite(point[1])
                  )
                : []
            )
            .filter((mark) => mark.length >= 3)
        : [];
    const details = readMarks(parsed.details, 30);
    const holes = readMarks(parsed.holes, 60);
    return points.length >= 4
      ? {
          points,
          width: 0,
          height: 0,
          ...(details.length ? { details } : {}),
          ...(holes.length ? { holes } : {}),
        }
      : null;
  } catch {
    return null;
  }
}
