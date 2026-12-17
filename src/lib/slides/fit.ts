import { fontStack, type FontId } from "./types";

/** The slide is 13.333 by 7.5 inches, or 960 by 540 points. */
const SLIDE_W = 960;
const SLIDE_H = 540;

/** Text never shrinks below this share of its set size. */
export const MIN_FIT_SCALE = 0.3;

type FitInput = {
  text?: string;
  font?: FontId;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  lineHeight?: number;
  bullets?: boolean;
  w?: number;
  h?: number;
};

export type TextFit = { scale: number; fits: boolean };

let measurer: CanvasRenderingContext2D | null | undefined;
const cache = new Map<string, TextFit>();

function context(): CanvasRenderingContext2D | null {
  if (measurer !== undefined) return measurer;
  measurer =
    typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  return measurer;
}

/** Counts the lines the text needs at one size. It wraps on spaces, like the slide. */
function countLines(
  ctx: CanvasRenderingContext2D,
  input: FitInput,
  size: number,
  width: number
): number {
  const family = input.font ? fontStack(input.font) : "system-ui, sans-serif";
  ctx.font = `${input.italic ? "italic " : ""}${input.bold ? "700 " : "400 "}${size}px ${family}`;
  const indent = input.bullets ? size * 1.3 : 0;
  const usable = Math.max(8, width - indent);
  let lines = 0;

  for (const paragraph of (input.text ?? "").split("\n")) {
    if (!paragraph) {
      lines += 1;
      continue;
    }
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (!line || ctx.measureText(candidate).width <= usable) line = candidate;
      else {
        lines += 1;
        line = word;
      }
    }
    if (line) lines += 1;
  }

  return lines;
}

function compute(input: FitInput): TextFit {
  const ctx = context();
  const text = input.text ?? "";
  const width = ((input.w ?? 0) / 100) * SLIDE_W;
  const height = ((input.h ?? 0) / 100) * SLIDE_H;
  const size = input.size ?? 20;
  const lineHeight = input.lineHeight ?? 1.3;

  if (!ctx || !text.trim() || width <= 4 || height <= 4) return { scale: 1, fits: true };

  const fitsAt = (scale: number) =>
    countLines(ctx, input, size * scale, width) * size * scale * lineHeight <= height + 1;

  if (fitsAt(1)) return { scale: 1, fits: true };
  if (!fitsAt(MIN_FIT_SCALE)) return { scale: MIN_FIT_SCALE, fits: false };

  let low = MIN_FIT_SCALE;
  let high = 1;
  for (let step = 0; step < 12; step += 1) {
    const middle = (low + high) / 2;
    if (fitsAt(middle)) low = middle;
    else high = middle;
  }
  return { scale: Math.round(low * 100) / 100, fits: true };
}

/**
 * How much to shrink a text box so its words fit. The editor, the PDF and the
 * PowerPoint file all use the same answer, so they show the same size.
 */
export function measureTextFit(input: FitInput): TextFit {
  const key = [
    input.text,
    input.font,
    input.size,
    input.bold,
    input.italic,
    input.lineHeight,
    input.bullets,
    input.w,
    input.h,
  ].join("|");
  const hit = cache.get(key);
  if (hit) return hit;
  const result = compute(input);
  if (cache.size > 500) cache.clear();
  cache.set(key, result);
  return result;
}
