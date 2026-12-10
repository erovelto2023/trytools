/**
 * Find the subject in a picture: its silhouette, not the whole rectangle.
 * A picture with see-through pixels uses them. An opaque picture uses the
 * colour difference from its own border, holes are filled, and the result is
 * cropped to the subject.
 */

export type PictureMask = boolean[][];

export type MaskResult = {
  mask: PictureMask;
  /** The share of the picture that the subject covers, 0 to 1. */
  area: number;
  /** True when the picture had see-through pixels. */
  usedAlpha: boolean;
};

function channelDistance(
  red: number,
  green: number,
  blue: number,
  other: { red: number; green: number; blue: number }
): number {
  return Math.hypot(red - other.red, green - other.green, blue - other.blue);
}

/** The average colour of the outer edge of the picture. */
function borderColour(data: Uint8ClampedArray, size: number) {
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;
  const add = (x: number, y: number) => {
    const at = (y * size + x) * 4;
    red += data[at]!;
    green += data[at + 1]!;
    blue += data[at + 2]!;
    count += 1;
  };
  for (let step = 0; step < size; step += 2) {
    add(step, 0);
    add(step, size - 1);
    add(0, step);
    add(size - 1, step);
  }
  return { red: red / count, green: green / count, blue: blue / count };
}

/** Fill every gap that is fully inside the shape, such as an eye. */
function fillHoles(mask: PictureMask, size: number): void {
  const outside = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const queue: [number, number][] = [];
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    if (outside[y]![x] || mask[y]![x]) return;
    outside[y]![x] = true;
    queue.push([x, y]);
  };
  for (let index = 0; index < size; index += 1) {
    push(index, 0);
    push(index, size - 1);
    push(0, index);
    push(size - 1, index);
  }
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const [x, y] = queue[cursor]!;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!mask[y]![x] && !outside[y]![x]) mask[y]![x] = true;
    }
  }
}

/** Crop to the subject and keep the crop square, so the maze is not stretched. */
function trimToSubject(mask: PictureMask): PictureMask {
  const height = mask.length;
  const width = mask[0]?.length ?? 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!mask[y]![x]) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) return mask;

  const span = Math.max(maxX - minX + 1, maxY - minY + 1);
  const margin = Math.max(1, Math.round(span * 0.04));
  const size = span + margin * 2;
  const centreX = (minX + maxX) / 2;
  const centreY = (minY + maxY) / 2;
  const startX = Math.round(centreX - size / 2);
  const startY = Math.round(centreY - size / 2);

  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => {
      const x = startX + col;
      const y = startY + row;
      if (x < 0 || y < 0 || x >= width || y >= height) return false;
      return mask[y]![x] === true;
    })
  );
}

/**
 * Read an RGBA picture and return the subject mask.
 * Higher strength lets more colours count as the subject.
 */
export function buildSubjectMask(
  data: Uint8ClampedArray,
  size: number,
  strength = 50,
  /** Pass false when the empty margin around the picture is transparent. */
  transparentOverride?: boolean
): MaskResult {
  const mask: PictureMask = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );

  let transparent = transparentOverride ?? false;
  if (transparentOverride === undefined) {
    for (let index = 3; index < data.length; index += 4) {
      if (data[index]! < 250) {
        transparent = true;
        break;
      }
    }
  }

  if (transparent) {
    /* A cut-out picture already tells us its shape. */
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        mask[y]![x] = data[(y * size + x) * 4 + 3]! > 128;
      }
    }
  } else {
    const border = borderColour(data, size);
    const tolerance = 28 + (Math.min(100, Math.max(0, strength)) / 100) * 130;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const at = (y * size + x) * 4;
        mask[y]![x] =
          channelDistance(data[at]!, data[at + 1]!, data[at + 2]!, border) > tolerance;
      }
    }

    /* If the colour test found nothing, fall back to the brightness split. */
    let found = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) if (mask[y]![x]) found += 1;
    }
    const foundShare = found / (size * size);
    if (foundShare < 0.02 || foundShare > 0.9) {
      let total = 0;
      for (let index = 0; index < data.length; index += 4) {
        total += (data[index]! + data[index + 1]! + data[index + 2]!) / 3;
      }
      const mean = total / (data.length / 4);
      let bright = 0;
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const at = (y * size + x) * 4;
          const value = (data[at]! + data[at + 1]! + data[at + 2]!) / 3;
          mask[y]![x] = value > mean;
          if (mask[y]![x]) bright += 1;
        }
      }
      const brightShare = bright / (size * size);
      const lightIsSubject = brightShare <= 0.85 && brightShare >= 0.05;
      if (!lightIsSubject) {
        for (let y = 0; y < size; y += 1) {
          for (let x = 0; x < size; x += 1) mask[y]![x] = !mask[y]![x];
        }
      }
    }
  }

  fillHoles(mask, size);

  let area = 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) if (mask[y]![x]) area += 1;
  }

  return {
    mask: trimToSubject(mask),
    area: area / (size * size),
    usedAlpha: transparent,
  };
}
