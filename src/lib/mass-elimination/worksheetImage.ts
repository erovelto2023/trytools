import type { MassCustomFont, MassPageElement } from "./types";
import { WORKSHEET_SIZES, type WorksheetPageSize } from "./worksheet";

/**
 * A worksheet page drawn as an image for a shop listing or a thumbnail.
 * The PDF remains the print master. Items sit on the trim page, so the
 * picture has no bleed.
 */
const DPI = 300;
/** Points to pixels at this DPI. */
const PT = DPI / 72;

export type WorksheetImageFormat = "png" | "jpeg";

export type WorksheetImagePage = {
  elements: MassPageElement[];
  background?: string;
};

export type WorksheetImageOptions = {
  pageSize: WorksheetPageSize;
  format: WorksheetImageFormat;
  /** Print the page number in the footer, as the PDF does. */
  pageNumbers?: boolean;
  footer?: string;
  fonts?: MassCustomFont[];
  /** Name for the file. The page number is added after it. */
  name?: string;
};

/** Font stacks for the three fonts every PDF can print. */
const FONT_STACKS: Record<string, string> = {
  times: '"Times New Roman", Times, serif',
  helvetica: 'Helvetica, Arial, sans-serif',
  courier: '"Courier New", Courier, monospace',
};

/** Families this page already added to the browser. */
const loadedFamilies = new Set<string>();

/** The same character swaps as the PDF, so both outputs show the same words. */
function clean(value: string): string {
  return String(value)
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00b7/g, "-")
    .replace(/\u2019/g, "'")
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u00a0/g, " ");
}

/** Add the author's own font files to the browser, so the image uses them too. */
async function prepareFonts(fonts: MassCustomFont[]): Promise<void> {
  for (const font of fonts) {
    const family = `mass-font-${font.id}`;
    if (loadedFamilies.has(family)) continue;
    try {
      const face = new FontFace(family, `url(${font.src})`);
      const ready = await face.load();
      document.fonts.add(ready);
    } catch {
      // A file the browser cannot read is skipped, as in the PDF.
    }
    loadedFamilies.add(family);
  }
}

function familyFor(element: MassPageElement, fonts: MassCustomFont[]): string {
  if (element.fontId && fonts.some((font) => font.id === element.fontId)) {
    return `"mass-font-${element.fontId}", ${FONT_STACKS.times}`;
  }
  return FONT_STACKS[element.fontFamily ?? "times"] ?? FONT_STACKS.times;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("An image on this page cannot be read."));
    image.src = src;
  });
}

/** Break words into lines that fit the box, as the PDF does. */
function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (!current || context.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    if (lines.length >= maxLines) break;
  }
  return lines.slice(0, maxLines);
}

function dashFor(
  context: CanvasRenderingContext2D,
  element: MassPageElement
): void {
  if (element.dash === "dashed") context.setLineDash([3 * PT, 2 * PT]);
  else if (element.dash === "dotted") context.setLineDash([0.8 * PT, 2 * PT]);
  else context.setLineDash([]);
}

/** Draw one page at 300 DPI. */
export async function worksheetPageBlob(
  page: WorksheetImagePage,
  options: WorksheetImageOptions & { pageIndex?: number }
): Promise<Blob> {
  const size = WORKSHEET_SIZES[options.pageSize];
  const width = Math.round(size.width * DPI);
  const height = Math.round(size.height * DPI);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw the page image.");

  const fonts = options.fonts ?? [];
  await prepareFonts(fonts);

  const xPx = (percent: number) => (percent / 100) * width;
  const yPx = (percent: number) => (percent / 100) * height;
  const wPx = (percent: number) => (percent / 100) * width;
  const hPx = (percent: number) => (percent / 100) * height;

  /* The page background. Every image gets an opaque sheet, also for JPEG. */
  context.fillStyle = page.background || "#ffffff";
  context.fillRect(0, 0, width, height);

  for (const element of page.elements) {
    const x = xPx(element.x);
    const y = yPx(element.y);
    const w = wPx(element.w);
    const h = hPx(element.h);
    context.save();
    context.globalAlpha = element.opacity ?? 1;

    if (element.type === "box") {
      const radius = Math.max(0, element.radius ?? 0) * PT;
      context.beginPath();
      if (radius > 0) {
        if (typeof context.roundRect === "function") {
          context.roundRect(x, y, w, h, Math.min(radius, Math.min(w, h) / 2));
        } else {
          context.rect(x, y, w, h);
        }
      } else {
        context.rect(x, y, w, h);
      }
      if (element.fill) {
        context.fillStyle = element.fill;
        context.fill();
      }
      if (element.borderColor) {
        context.strokeStyle = element.borderColor;
        context.lineWidth = Math.max(0.2, (element.strokeWidth ?? 1) * PT);
        dashFor(context, element);
        context.stroke();
      }
      context.restore();
      continue;
    }

    if (element.type === "line") {
      context.strokeStyle = element.color || "#25201a";
      context.lineWidth = Math.max(0.2, (element.strokeWidth ?? 1) * PT);
      dashFor(context, element);
      context.beginPath();
      context.moveTo(x, y + h / 2);
      context.lineTo(x + w, y + h / 2);
      context.stroke();
      context.restore();
      continue;
    }

    if (element.type === "image") {
      if (element.src) {
        try {
          const image = await loadImage(element.src);
          const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight);
          const drawW = image.naturalWidth * scale;
          const drawH = image.naturalHeight * scale;
          context.drawImage(image, x + (w - drawW) / 2, y + (h - drawH) / 2, drawW, drawH);
        } catch {
          // A broken image must not stop the export.
        }
      }
      context.restore();
      continue;
    }

    if (element.type === "text") {
      const text = clean(element.text ?? "");
      if (!text.trim()) {
        context.restore();
        continue;
      }
      if (element.highlight) {
        context.fillStyle = element.highlight;
        context.fillRect(x, y, w, h);
      }
      const fontPt = element.fontSize ?? 12;
      const lineStep = fontPt * (element.lineHeight ?? 1.35) * PT;
      const pad = 0.05 * DPI;
      const family = familyFor(element, fonts);
      context.font = `${element.italic ? "italic " : ""}${
        element.bold ? "bold " : ""
      }${fontPt * PT}px ${family}`;
      context.fillStyle = element.color || "#25201a";
      context.textBaseline = "alphabetic";
      const maxLines = Math.max(1, Math.floor((h - pad * 2) / lineStep));
      const lines = wrapText(context, text, Math.max(4, w - pad * 2), maxLines);
      const align = element.align ?? "left";
      context.textAlign = align === "center" ? "center" : align === "right" ? "right" : "left";
      const textX = align === "center" ? x + w / 2 : align === "right" ? x + w - pad : x + pad;
      const blockHeight = lines.length * lineStep;
      const valign = element.valign ?? "top";
      let top = y + pad;
      if (valign === "middle") top = y + Math.max(pad, (h - blockHeight) / 2);
      if (valign === "bottom") top = y + Math.max(pad, h - blockHeight - pad);
      lines.forEach((line, index) => {
        context.fillText(line, textX, top + fontPt * PT + index * lineStep);
      });
      context.restore();
      continue;
    }

    context.restore();
  }

  /* The page number and the footer sit in the bottom margin, as in the PDF. */
  const footerText = clean(options.footer ?? "").trim();
  if (options.pageNumbers || footerText) {
    context.save();
    context.fillStyle = "#696969";
    context.font = `normal ${9 * PT}px ${FONT_STACKS.helvetica}`;
    context.textBaseline = "alphabetic";
    const lineY = height - 0.32 * DPI;
    if (footerText) {
      context.textAlign = "left";
      context.fillText(footerText.slice(0, 120), 0.45 * DPI, lineY);
    }
    if (options.pageNumbers) {
      context.textAlign = "center";
      context.fillText(String((options.pageIndex ?? 0) + 1), width / 2, lineY);
    }
    context.restore();
  }

  const mime = options.format === "jpeg" ? "image/jpeg" : "image/png";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, options.format === "jpeg" ? 0.92 : undefined)
  );
  if (!blob) throw new Error("The page image could not be saved.");
  return blob;
}

function fileBase(name: string | undefined): string {
  return (name || "worksheet")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 40) || "worksheet";
}

/** Save one page as an image file. */
export async function downloadWorksheetPageImage(
  pages: WorksheetImagePage[],
  pageIndex: number,
  options: WorksheetImageOptions
): Promise<void> {
  const page = pages[pageIndex];
  if (!page) return;
  const blob = await worksheetPageBlob(page, { ...options, pageIndex });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${fileBase(options.name)}-page-${String(pageIndex + 1).padStart(2, "0")}.${
    options.format === "jpeg" ? "jpg" : "png"
  }`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Save every page as its own image file. */
export async function downloadWorksheetPageImages(
  pages: WorksheetImagePage[],
  options: WorksheetImageOptions
): Promise<void> {
  for (let index = 0; index < pages.length; index += 1) {
    await downloadWorksheetPageImage(pages, index, options);
    /* A short gap helps the browser accept more than one file. */
    await new Promise((resolve) => window.setTimeout(resolve, 350));
  }
}
