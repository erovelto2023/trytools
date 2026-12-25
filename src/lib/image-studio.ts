/**
 * Client-safe helpers for the image and design tools (background removal,
 * favicons, palettes, presets and text layout). No DOM or database APIs live
 * here so the same code runs in tests.
 */

export type Rgb = { r: number; g: number; b: number };
export type Hsl = { h: number; s: number; l: number };

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/* ------------------------------------------------------------------ */
/* Color helpers                                                       */
/* ------------------------------------------------------------------ */

export function hexToRgb(hex: string): Rgb | null {
  const clean = (hex ?? "").trim().replace(/^#/, "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((char) => char + char)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b]
    .map((value) =>
      Math.round(clamp(Number(value) || 0, 0, 255))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const red = clamp(r, 0, 255) / 255;
  const green = clamp(g, 0, 255) / 255;
  const blue = clamp(b, 0, 255) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
  }
  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;
  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  return { h: hue, s: Math.round(saturation * 100), l: Math.round(lightness * 100) };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const hue = ((h % 360) + 360) % 360;
  const saturation = clamp(s, 0, 100) / 100;
  const lightness = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

/** Mixes two hex colors. weight 1 returns the first color, 0 returns the second. */
export function mixColors(aHex: string, bHex: string, weight = 0.5): string {
  const a = hexToRgb(aHex) ?? { r: 0, g: 0, b: 0 };
  const b = hexToRgb(bHex) ?? { r: 255, g: 255, b: 255 };
  const t = clamp(weight, 0, 1);
  return rgbToHex({
    r: a.r * t + b.r * (1 - t),
    g: a.g * t + b.g * (1 - t),
    b: a.b * t + b.b * (1 - t),
  });
}

/** Euclidean distance between two colors, 0 to about 441.7. */
export function colorDistance(a: Rgb, b: Rgb): number {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

/** Picks dark or white text that reads well on the given background. */
export function contrastText(backgroundHex: string): string {
  const rgb = hexToRgb(backgroundHex);
  if (!rgb) return "#0f172a";
  const channels = [rgb.r, rgb.g, rgb.b].map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.35 ? "#0f172a" : "#ffffff";
}

export type HarmonyRule =
  | "complementary"
  | "analogous"
  | "triadic"
  | "split"
  | "tetradic"
  | "monochrome";

export const HARMONY_RULES: { value: HarmonyRule; label: string }[] = [
  { value: "complementary", label: "Complementary" },
  { value: "analogous", label: "Analogous" },
  { value: "triadic", label: "Triadic" },
  { value: "split", label: "Split complementary" },
  { value: "tetradic", label: "Tetradic" },
  { value: "monochrome", label: "Monochrome" },
];

/** Builds a matching color set from one base color and a harmony rule. */
export function paletteFromBase(baseHex: string, rule: HarmonyRule): string[] {
  const base = hexToRgb(baseHex) ?? { r: 79, g: 70, b: 229 };
  const hsl = rgbToHsl(base);
  const baseColor = rgbToHex(base);
  const shift = (degrees: number, s = hsl.s, l = hsl.l): string =>
    rgbToHex(hslToRgb({ h: (((hsl.h + degrees) % 360) + 360) % 360, s, l }));

  switch (rule) {
    case "complementary":
      return [baseColor, shift(180)];
    case "analogous":
      return [shift(-30), shift(-15), baseColor, shift(15), shift(30)];
    case "triadic":
      return [baseColor, shift(120), shift(240)];
    case "split":
      return [baseColor, shift(150), shift(210)];
    case "tetradic":
      return [baseColor, shift(90), shift(180), shift(270)];
    case "monochrome":
      return [
        shift(0, hsl.s, clamp(hsl.l - 30, 0, 100)),
        shift(0, hsl.s, clamp(hsl.l - 15, 0, 100)),
        baseColor,
        shift(0, hsl.s, clamp(hsl.l + 15, 0, 100)),
        shift(0, hsl.s, clamp(hsl.l + 30, 0, 100)),
      ];
    default:
      return [baseColor];
  }
}

/** A light-to-dark ramp from one base color. */
export function colorRamp(baseHex: string, steps = 7): string[] {
  const base = rgbToHsl(hexToRgb(baseHex) ?? { r: 79, g: 70, b: 229 });
  const count = Math.max(1, Math.floor(steps));
  const result: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const t = count === 1 ? 0.5 : index / (count - 1);
    const lightness = 95 - t * 80;
    result.push(rgbToHex(hslToRgb({ h: base.h, s: base.s, l: lightness })));
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Background removal                                                  */
/* ------------------------------------------------------------------ */

export type BackgroundOptions = {
  /** 0 to 100. 0 removes only exact matches, 100 removes every connected pixel. */
  tolerance?: number;
  background?: Rgb;
  /** Keeps edge pixels half transparent for a softer outline. */
  softEdges?: boolean;
};

/** Average color of the four corners of an RGBA image. */
export function cornerColor(pixels: Uint8ClampedArray, width: number, height: number): Rgb {
  if (width <= 0 || height <= 0) return { r: 255, g: 255, b: 255 };
  const points = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (const index of points) {
    if (index + 2 < pixels.length) {
      r += pixels[index];
      g += pixels[index + 1];
      b += pixels[index + 2];
      count += 1;
    }
  }
  if (count === 0) return { r: 255, g: 255, b: 255 };
  return { r: Math.round(r / count), g: Math.round(g / count), b: Math.round(b / count) };
}

/**
 * Makes pixels transparent when they touch the image border (directly or
 * through other matching pixels) and are close to the background color.
 * Works on the RGBA array in place and returns the number of pixels cleared.
 */
export function removeBackgroundPixels(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  options: BackgroundOptions = {}
): number {
  const total = Math.floor(width) * Math.floor(height);
  if (width <= 0 || height <= 0 || pixels.length < total * 4) return 0;
  const tolerance = clamp(Number(options.tolerance ?? 15), 0, 100);
  const background = options.background ?? cornerColor(pixels, width, height);
  const limit = (tolerance / 100) * 441.673;
  const limitSquared = limit * limit;
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const matches = (index: number): boolean => {
    const offset = index * 4;
    if (pixels[offset + 3] === 0) return true;
    const dr = pixels[offset] - background.r;
    const dg = pixels[offset + 1] - background.g;
    const db = pixels[offset + 2] - background.b;
    return dr * dr + dg * dg + db * db <= limitSquared;
  };

  const push = (index: number) => {
    if (removed[index]) return;
    if (!matches(index)) return;
    removed[index] = 1;
    queue[tail] = index;
    tail += 1;
  };

  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }

  while (head < tail) {
    const index = queue[head];
    head += 1;
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0) push(index - 1);
    if (x < width - 1) push(index + 1);
    if (y > 0) push(index - width);
    if (y < height - 1) push(index + width);
  }

  let count = 0;
  for (let index = 0; index < total; index += 1) {
    if (!removed[index]) continue;
    if (pixels[index * 4 + 3] > 0) count += 1;
    pixels[index * 4 + 3] = 0;
  }

  if (options.softEdges) {
    const edge: number[] = [];
    for (let index = 0; index < total; index += 1) {
      if (removed[index]) continue;
      const x = index % width;
      const y = (index - x) / width;
      const touches =
        (x > 0 && removed[index - 1] === 1) ||
        (x < width - 1 && removed[index + 1] === 1) ||
        (y > 0 && removed[index - width] === 1) ||
        (y < height - 1 && removed[index + width] === 1);
      if (touches) edge.push(index);
    }
    for (const index of edge) {
      if (pixels[index * 4 + 3] > 0) {
        pixels[index * 4 + 3] = Math.round(pixels[index * 4 + 3] * 0.5);
      }
    }
  }

  return count;
}

/* ------------------------------------------------------------------ */
/* Text and presets                                                    */
/* ------------------------------------------------------------------ */

/** Up to two initials from a name, or the first letters of one short word. */
export function initialsFromName(name: string, max = 2): string {
  const words = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, max).toUpperCase();
  return words
    .slice(0, max)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

/** Splits text into lines of at most maxChars characters, breaking long words. */
export function wrapWords(text: string, maxChars: number): string[] {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const limit = Math.max(1, Math.floor(maxChars));
  const lines: string[] = [];
  let line = "";
  for (const word of clean.split(" ")) {
    let current = word;
    while (current.length > limit) {
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(current.slice(0, limit));
      current = current.slice(limit);
    }
    if (!line) line = current;
    else if (line.length + 1 + current.length <= limit) line = `${line} ${current}`;
    else {
      lines.push(line);
      line = current;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export type SizePreset = { id: string; label: string; width: number; height: number };

export const SOCIAL_PRESETS: SizePreset[] = [
  { id: "facebook-post", label: "Facebook post", width: 1200, height: 630 },
  { id: "instagram-post", label: "Instagram post", width: 1080, height: 1080 },
  { id: "instagram-story", label: "Instagram story", width: 1080, height: 1920 },
  { id: "x-post", label: "X post", width: 1600, height: 900 },
  { id: "linkedin-post", label: "LinkedIn post", width: 1200, height: 627 },
  { id: "youtube-thumbnail", label: "YouTube thumbnail", width: 1280, height: 720 },
  { id: "pinterest-pin", label: "Pinterest pin", width: 1000, height: 1500 },
];

export const FAVICON_SIZES = [16, 32, 48, 180, 192, 512];
export const PROFILE_SIZES = [256, 512, 1024];

export const LOGO_PALETTES: { name: string; primary: string; accent: string; dark: string }[] = [
  { name: "Forest", primary: "#0f766e", accent: "#f59e0b", dark: "#0f172a" },
  { name: "Ocean", primary: "#1d4ed8", accent: "#38bdf8", dark: "#0f172a" },
  { name: "Sunset", primary: "#be123c", accent: "#fb923c", dark: "#3b0a1e" },
  { name: "Violet", primary: "#6d28d9", accent: "#c084fc", dark: "#1e1b4b" },
  { name: "Mono", primary: "#111827", accent: "#9ca3af", dark: "#111827" },
];

export const SOCIAL_THEMES: { name: string; bg1: string; bg2: string; text: string }[] = [
  { name: "Indigo", bg1: "#4338ca", bg2: "#0ea5e9", text: "#ffffff" },
  { name: "Sunset", bg1: "#9a3412", bg2: "#db2777", text: "#ffffff" },
  { name: "Forest", bg1: "#064e3b", bg2: "#0d9488", text: "#ffffff" },
  { name: "Midnight", bg1: "#0f172a", bg2: "#334155", text: "#f8fafc" },
  { name: "Cream", bg1: "#fef3c7", bg2: "#fde68a", text: "#3b2f0b" },
];

/* ------------------------------------------------------------------ */
/* Favicon ICO container                                               */
/* ------------------------------------------------------------------ */

export type IcoEntry = { size: number; png: Uint8Array };

/**
 * Wraps PNG files in an ICO container. Browsers and Windows read PNG data
 * inside ICO files, so the same PNGs can be reused without re-encoding.
 */
export function buildIco(entries: IcoEntry[]): Uint8Array {
  const list = entries.filter((entry) => entry.size > 0 && entry.png.length > 0);
  const headerSize = 6 + 16 * list.length;
  const total = headerSize + list.reduce((sum, entry) => sum + entry.png.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, list.length, true);
  let offset = headerSize;
  list.forEach((entry, index) => {
    const base = 6 + index * 16;
    out[base] = entry.size >= 256 ? 0 : entry.size;
    out[base + 1] = entry.size >= 256 ? 0 : entry.size;
    out[base + 2] = 0;
    out[base + 3] = 0;
    view.setUint16(base + 4, 1, true);
    view.setUint16(base + 6, 32, true);
    view.setUint32(base + 8, entry.png.length, true);
    view.setUint32(base + 12, offset, true);
    out.set(entry.png, offset);
    offset += entry.png.length;
  });
  return out;
}
