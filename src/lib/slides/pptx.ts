/**
 * Writes a .pptx with PptxGenJS. The deck model maps straight onto the
 * library's text, shape, picture and speaker-note calls, so this file stays a
 * translator instead of a file-format writer.
 *
 * PptxGenJS has no slide transitions, so a small final step adds the three
 * transition tags to its output. The file is valid without that step.
 */

import {
  SLIDE_HEIGHT_IN,
  SLIDE_WIDTH_IN,
  fontPptx,
  isColour,
  readableText,
  themeById,
  type Deck,
  type SlideElement,
  type Theme,
  type Transition,
} from "./types";
import { measureTextFit } from "./fit";
import { htmlHasList, htmlToPlainText, parseHtml } from "./html";

type PptxConstructor = typeof import("pptxgenjs").default;
type Pptx = InstanceType<PptxConstructor>;
type PptxSlide = ReturnType<Pptx["addSlide"]>;
type TextPropsArray = Extract<Parameters<PptxSlide["addText"]>[0], unknown[]>;

const PPTX_MIME =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const LAYOUT_NAME = "TRYTOOLS_16X9";

function hex(value: string | undefined, fallback: string): string {
  return (isColour(value) ? value : fallback).slice(1).toUpperCase();
}

/** PptxGenJS wants base64 with the media type and no "data:" prefix. */
export function imageData(src: string): string | null {
  const match = /^data:(image\/(?:png|jpe?g));base64,(.+)$/i.exec(src);
  if (!match) return null;
  const type = match[1].toLowerCase().replace("image/jpg", "image/jpeg");
  return `${type};base64,${match[2]}`;
}

/** Inches from a percent of the slide. */
function inchX(percent: number): number {
  return (percent / 100) * SLIDE_WIDTH_IN;
}

function inchY(percent: number): number {
  return (percent / 100) * SLIDE_HEIGHT_IN;
}

export function transitionXml(transition: Transition): string {
  if (transition === "push") return '<p:transition spd="med"><p:push dir="l"/></p:transition>';
  if (transition === "wipe") return '<p:transition spd="med"><p:wipe dir="l"/></p:transition>';
  if (transition === "fade") return '<p:transition spd="med"><p:fade/></p:transition>';
  return "";
}

/** Adds the slide transitions that PptxGenJS does not write. A failure here
 *  returns the library's file unchanged. */
async function withTransitions(buffer: ArrayBuffer, deck: Deck): Promise<Blob> {
  try {
    type JSZipClass = typeof import("jszip");
    const module = (await import("jszip")) as unknown as JSZipClass & { default?: JSZipClass };
    const JSZip = module.default ?? module;
    const zip = await JSZip.loadAsync(buffer);
    let changed = false;

    await Promise.all(
      deck.slides.map(async (slide, index) => {
        const tag = transitionXml(slide.transition);
        if (!tag) return;
        const name = `ppt/slides/slide${index + 1}.xml`;
        const file = zip.file(name);
        if (!file) return;
        const xml = await file.async("string");
        if (xml.includes("<p:transition") || !xml.includes("</p:sld>")) return;
        zip.file(name, xml.replace("</p:sld>", `${tag}</p:sld>`));
        changed = true;
      })
    );

    if (!changed) return new Blob([buffer], { type: PPTX_MIME });
    const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
    return new Blob([bytes.buffer.slice(0) as ArrayBuffer], { type: PPTX_MIME });
  } catch {
    return new Blob([buffer], { type: PPTX_MIME });
  }
}

export function deckFileName(deck: Deck, extension: string): string {
  const base = deck.title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "presentation"}.${extension}`;
}

/** Builds a .pptx ready to download. */
export async function buildPptx(deck: Deck): Promise<Blob> {
  /* The CommonJS build exports the class itself; the ESM build exports it as
     "default". Take whichever one this bundler hands over. */
  const module = (await import("pptxgenjs")) as unknown as PptxConstructor & {
    default?: PptxConstructor;
  };
  const PptxGenJS = module.default ?? module;
  const pptx = new PptxGenJS();
  const theme = themeById(deck.theme);

  pptx.defineLayout({ name: LAYOUT_NAME, width: SLIDE_WIDTH_IN, height: SLIDE_HEIGHT_IN });
  pptx.layout = LAYOUT_NAME;
  pptx.title = deck.title;
  pptx.author = "TryTools Slide Maker";
  pptx.subject = "Slide deck";

  for (const source of deck.slides) {
    const slide = pptx.addSlide();
    const background = source.backgroundImage ? imageData(source.backgroundImage) : null;
    if (background) slide.background = { data: background };
    else slide.background = { color: hex(source.background, theme.bg) };

    /* A drawn HTML cover goes in first, as a full-slide picture, so every box
       sits on top of it. The background API would name a JPEG as a PNG. */
    if (source.coverImage) {
      const cover = imageData(source.coverImage);
      if (cover) {
        slide.addImage({ data: cover, x: 0, y: 0, w: SLIDE_WIDTH_IN, h: SLIDE_HEIGHT_IN });
      }
    }

    for (const element of source.elements) {
      addElement(pptx, slide, element, theme);
    }

    if (source.notes.trim()) slide.addNotes(source.notes);
  }

  if (!deck.slides.length) pptx.addSlide();

  const output = (await pptx.write({ outputType: "arraybuffer" })) as ArrayBuffer;
  return withTransitions(output, deck);
}

function addElement(pptx: Pptx, slide: PptxSlide, element: SlideElement, theme: Theme): void {
  const box = {
    x: inchX(element.x),
    y: inchY(element.y),
    w: inchX(element.w),
    h: inchY(element.h),
  };

  if (element.type === "text") {
    /* The font shrinks to fit, so the words stay inside the box in PowerPoint too. */
    const fontSize = Math.round((element.size ?? 20) * measureTextFit(element).scale * 10) / 10;
    const options = {
      ...box,
      fontFace: fontPptx(element.font),
      fontSize,
      bold: element.bold === true,
      italic: element.italic === true,
      underline: element.underline ? ({ style: "sng" } as const) : undefined,
      color: hex(element.color, theme.ink),
      align: element.align ?? "left",
      valign: element.valign ?? "top",
      margin: 0,
      fit: "none" as const,
      isTextBox: true,
      lineSpacingMultiple: element.lineHeight ?? 1.3,
      fill: element.fill ? { color: hex(element.fill, "#ffffff") } : undefined,
    };

    if (element.bullets) {
      /* One paragraph per line, each with its own bullet. */
      const lines = (element.text ?? "").split("\n");
      slide.addText(
        lines.map((line, index) => ({
          text: line || " ",
          options: {
            bullet: true,
            breakLine: index < lines.length - 1,
            fontSize,
          },
        })),
        options
      );
    } else {
      slide.addText(element.text ?? "", options);
    }
    return;
  }

  if (element.type === "html") {
    const blocks = parseHtml(element.html ?? "");
    if (!blocks.length) return;
    const fontSize =
      Math.round(
        (element.size ?? 16) *
          measureTextFit({
            text: htmlToPlainText(blocks),
            font: element.font,
            size: element.size ?? 16,
            lineHeight: element.lineHeight,
            w: element.w,
            h: element.h,
            bullets: htmlHasList(blocks),
          }).scale *
          10
      ) / 10;

    const runs: TextPropsArray = [];
    for (const block of blocks) {
      block.runs.forEach((run, index) => {
        runs.push({
          text: run.text,
          options: {
            bold: run.bold === true,
            italic: run.italic === true,
            underline: run.underline ? ({ style: "sng" } as const) : undefined,
            color: hex(element.color, theme.ink),
            fontFace: fontPptx(element.font),
            fontSize,
            hyperlink: run.href ? { url: run.href } : undefined,
            bullet:
              block.list && index === 0
                ? block.list === "ul"
                  ? true
                  : ({ type: "number" } as const)
                : false,
            breakLine: index === block.runs.length - 1,
          },
        });
      });
    }

    if (!runs.length) return;
    slide.addText(runs, {
      ...box,
      margin: 0,
      fit: "none",
      isTextBox: true,
      align: element.align ?? "left",
      valign: element.valign ?? "top",
      lineSpacingMultiple: element.lineHeight ?? 1.3,
    });
    return;
  }

  if (element.type === "table") {
    const rows = (element.rows ?? []).filter((row) => Array.isArray(row));
    if (!rows.length) return;
    const columns = Math.max(1, ...rows.map((row) => row.length));
    const headerFill = element.headerFill ?? theme.accent;
    const headerText = readableText(headerFill, theme.ink);
    const body = hex(element.color, theme.ink);
    const cells = rows.map((row, rowIndex) => {
      const header = rowIndex === 0;
      const shade = element.stripe !== false && rowIndex % 2 === 0;
      return Array.from({ length: columns }, (_, cellIndex) => ({
        text: row[cellIndex] ?? "",
        options: {
          bold: header,
          color: header ? hex(headerText, theme.ink) : body,
          fill: {
            color: header ? hex(headerFill, theme.accent) : shade ? hex(theme.surface, "#f1f5f9") : hex(theme.bg, "#ffffff"),
          },
          align: element.align ?? "left",
          fontFace: fontPptx(element.font),
          fontSize: element.size ?? 14,
        },
      }));
    });

    slide.addTable(cells, {
      ...box,
      colW: box.w / columns,
      rowH: box.h / rows.length,
      border: { type: "solid", pt: 1, color: hex(element.borderColor, theme.muted) },
      fontFace: fontPptx(element.font),
      fontSize: element.size ?? 14,
      autoPage: false,
    });
    return;
  }

  if (element.type === "shape") {
    const radius = Math.max(0, element.radius ?? 0);
    const shorter = Math.max(0.01, Math.min(box.w, box.h));
    slide.addShape(radius > 0 ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, {
      ...box,
      rectRadius: radius > 0 ? Math.min(1, radius / 72 / shorter) : undefined,
      fill: {
        color: hex(element.fill, "#2563eb"),
        transparency:
          element.opacity !== undefined && element.opacity < 1
            ? Math.round((1 - element.opacity) * 100)
            : 0,
      },
      line:
        element.borderColor && (element.borderWidth ?? 0) > 0
          ? { color: hex(element.borderColor, "#000000"), width: element.borderWidth ?? 1 }
          : { width: 0 },
    });
    return;
  }

  const data = element.src ? imageData(element.src) : null;
  if (!data) return;
  slide.addImage({
    data,
    ...box,
    sizing: { type: element.fit === "cover" ? "cover" : "contain", w: box.w, h: box.h },
    transparency:
      element.opacity !== undefined && element.opacity < 1
        ? Math.round((1 - element.opacity) * 100)
        : 0,
  });
}
