import { generateMaze, type Maze } from "./generate";
import {
  MAZE_PAPERS,
  renderMazeBadge,
  type MazeFill,
  type MazePaper,
  type MazeTexture,
} from "./render";

/**
 * A KDP paperback cover: back cover, spine and front cover in one file.
 * All lengths are inches. KDP asks for 0.125" bleed on every outside edge,
 * so the file is trim width x 2 + spine + 0.25 wide.
 */

export const BLEED = 0.125;

export const COVER_PAPERS = {
  white: { value: "white", label: "Black ink, white paper", thickness: 0.002252 },
  cream: { value: "cream", label: "Black ink, cream paper", thickness: 0.0025 },
  standard: { value: "standard", label: "Standard colour", thickness: 0.002252 },
  premium: { value: "premium", label: "Premium colour", thickness: 0.002347 },
} as const;

export type CoverPaper = keyof typeof COVER_PAPERS;

/** The KDP trims that match our page sizes. A4 is not a KDP trim. */
export const KDP_TRIMS: MazePaper[] = ["letter", "square", "8x10", "6x9"];

export const COVER_THEMES = {
  cream: {
    value: "cream",
    label: "Cream",
    bg: "#f6efe2",
    ink: "#1f2937",
    accent: "#b45309",
    panel: "#fffdf7",
  },
  forest: {
    value: "forest",
    label: "Forest",
    bg: "#e7efe9",
    ink: "#14251d",
    accent: "#166534",
    panel: "#fbfdfb",
  },
  sky: {
    value: "sky",
    label: "Sky",
    bg: "#e8eef7",
    ink: "#1e293b",
    accent: "#1d4ed8",
    panel: "#fcfdff",
  },
  blush: {
    value: "blush",
    label: "Blush",
    bg: "#fbede9",
    ink: "#2b1a17",
    accent: "#be123c",
    panel: "#fffdfc",
  },
} as const;

export type CoverTheme = keyof typeof COVER_THEMES;

export type CoverSettings = {
  trim: MazePaper;
  /** Printed pages of the interior, including the title page and answers. */
  pages: number;
  paper: CoverPaper;
  title: string;
  /** The small line above the title. */
  subtitle: string;
  author: string;
  blurb: string;
  theme: CoverTheme;
  fill: MazeFill;
  texture: MazeTexture;
  seed: number;
  /** A maze from the book plan. It keeps the cover and the book the same. */
  maze?: Maze;
};

export type CoverSpec = {
  width: number;
  height: number;
  spine: number;
  pages: number;
  trimWidth: number;
  trimHeight: number;
  /** KDP prints spine text only on books with more than 79 pages. */
  spineText: boolean;
};

export function coverSpec(settings: CoverSettings): CoverSpec {
  const paper = MAZE_PAPERS[settings.trim];
  const pages = Math.min(828, Math.max(24, Math.round(settings.pages / 2) * 2));
  const spine = pages * COVER_PAPERS[settings.paper].thickness;
  return {
    width: BLEED * 2 + paper.width * 2 + spine,
    height: BLEED * 2 + paper.height,
    spine,
    pages,
    trimWidth: paper.width,
    trimHeight: paper.height,
    spineText: pages > 79 && spine >= 0.25,
  };
}

const SANS = 'Arial, Helvetica, "Helvetica Neue", sans-serif';

function setFont(
  context: CanvasRenderingContext2D,
  points: number,
  weight: "400" | "700" = "400"
) {
  context.font = `${weight} ${points / 72}px ${SANS}`;
}

function drawText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: CanvasTextAlign = "center"
) {
  context.textAlign = align;
  context.textBaseline = "alphabetic";
  context.fillText(text, x, y);
}

function wrap(
  context: CanvasRenderingContext2D,
  text: string,
  points: number,
  maxWidth: number,
  maxLines: number
): string[] {
  setFont(context, points);
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (!line || context.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines.slice(0, maxLines);
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

/** Draw the whole cover: back cover, spine and front cover. */
export function drawCover(
  canvas: HTMLCanvasElement,
  settings: CoverSettings,
  dpi = 150
): void {
  const spec = coverSpec(settings);
  const theme = COVER_THEMES[settings.theme];
  canvas.width = Math.max(1, Math.round(spec.width * dpi));
  canvas.height = Math.max(1, Math.round(spec.height * dpi));
  const context = canvas.getContext("2d");
  if (!context) return;

  context.setTransform(dpi, 0, 0, dpi, 0, 0);
  context.fillStyle = theme.bg;
  context.fillRect(0, 0, spec.width, spec.height);

  const back = { x: BLEED, y: BLEED, w: spec.trimWidth, h: spec.trimHeight };
  const front = {
    x: BLEED + spec.trimWidth + spec.spine,
    y: BLEED,
    w: spec.trimWidth,
    h: spec.trimHeight,
  };

  /* ---------------- Front cover ---------------- */
  const centerX = front.x + front.w / 2;
  let cursor = front.y + 0.82;

  const subtitle = (settings.subtitle.trim() || "A maze book").toUpperCase().slice(0, 46);
  setFont(context, 9.5, "700");
  context.fillStyle = theme.accent;
  drawText(context, subtitle, centerX, cursor);
  cursor += 0.45;

  const title = settings.title.trim() || "Maze Book";
  const maxTitleWidth = front.w - 1.0;
  let titleSize = 46;
  let titleLines: string[] = [];
  for (;;) {
    setFont(context, titleSize, "700");
    titleLines = wrap(context, title, titleSize, maxTitleWidth, 2);
    const fits = titleLines.every((line) => context.measureText(line).width <= maxTitleWidth);
    if ((fits && titleLines.length <= 2) || titleSize <= 22) break;
    titleSize -= 2;
  }
  const titleLead = (titleSize / 72) * 1.1;
  context.fillStyle = theme.ink;
  titleLines.forEach((line, index) => {
    drawText(context, line, centerX, cursor + (titleSize / 72) + index * titleLead);
  });
  cursor += titleLines.length * titleLead + 0.06;

  context.fillStyle = theme.accent;
  context.fillRect(centerX - 0.6, cursor + 0.16, 1.2, 0.03);
  cursor += 0.46;

  const author = settings.author.trim();
  const authorY = front.y + front.h - 0.55;
  const panelRoom = authorY - (author ? 0.85 : 0.6) - cursor;
  if (panelRoom >= 1.5) {
    const panelSize = Math.min(front.w - 1.0, panelRoom);
    const panelX = centerX - panelSize / 2;
    context.fillStyle = theme.panel;
    roundedRect(context, panelX, cursor, panelSize, panelSize, 0.12);
    context.fill();

    const maze =
      settings.maze ??
      generateMaze("square", "medium", settings.seed, { id: "square", label: "Square" });
    const badge = renderMazeBadge(
      maze,
      {
        wallColor: theme.accent,
        fill: settings.fill,
        texture: settings.texture,
        wallScale: 1.1,
      },
      300
    );
    const pad = Math.max(0.12, panelSize * 0.05);
    context.drawImage(
      badge,
      panelX + pad,
      cursor + pad,
      panelSize - pad * 2,
      panelSize - pad * 2
    );
  }

  if (author) {
    setFont(context, 13, "700");
    context.fillStyle = theme.ink;
    drawText(context, author, centerX, authorY);
  }

  /* ---------------- Back cover ---------------- */
  const textX = back.x + 0.55;
  const textWidth = back.w - 1.1;
  let backY = back.y + 0.82;

  context.fillStyle = theme.accent;
  context.fillRect(textX, backY, 0.8, 0.035);
  backY += 0.45;

  const blurb = settings.blurb.trim();
  if (blurb) {
    setFont(context, 12);
    context.fillStyle = theme.ink;
    const lines = wrap(context, blurb, 12, textWidth, 16);
    lines.forEach((line, index) => {
      drawText(context, line, textX, backY + index * 0.225, "left");
    });
  }

  setFont(context, 9, "700");
  context.fillStyle = theme.ink;
  drawText(
    context,
    `${spec.pages} pages`,
    textX,
    back.y + back.h - 0.62,
    "left"
  );

  /* KDP adds the barcode here. Keep the area white and clear. */
  const barcodeW = 2;
  const barcodeH = 1.2;
  context.fillStyle = "#ffffff";
  context.fillRect(
    back.x + back.w - 0.25 - barcodeW,
    back.y + back.h - 0.25 - barcodeH,
    barcodeW,
    barcodeH
  );

  /* ---------------- Spine ---------------- */
  if (spec.spineText) {
    const spineX = BLEED + spec.trimWidth + spec.spine / 2;
    context.save();
    context.translate(spineX, spec.height / 2);
    context.rotate(-Math.PI / 2);
    context.fillStyle = theme.ink;
    context.textAlign = "left";
    context.textBaseline = "middle";

    const room = spec.trimHeight - 0.7;
    let size = 11;
    setFont(context, size, "700");
    while (context.measureText(title).width > room * 0.8 && size > 6) {
      size -= 1;
      setFont(context, size, "700");
    }
    const titleWidth = context.measureText(title).width;
    setFont(context, 8);
    const authorWidth = author ? context.measureText(author).width : 0;
    const gap = author ? 0.28 : 0;
    const total = titleWidth + gap + authorWidth;
    const start = -total / 2;

    setFont(context, size, "700");
    context.fillText(title, start, 0);
    if (author) {
      setFont(context, 8);
      context.fillText(author, start + titleWidth + gap, 0);
    }
    context.restore();
  }
}

function fileBase(title: string): string {
  const name = title
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 40);
  return name || "maze";
}

/** Build and download the one-page cover PDF, sized for KDP. */
export async function downloadCoverPdf(settings: CoverSettings): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const spec = coverSpec(settings);
  const canvas = document.createElement("canvas");
  drawCover(canvas, settings, 300);
  const doc = new jsPDF({
    unit: "in",
    format: [spec.width, spec.height],
    orientation: spec.width >= spec.height ? "landscape" : "portrait",
    compress: true,
  });
  doc.setProperties({
    title: `${settings.title.trim() || "Maze book"} cover`,
    subject: "KDP paperback cover",
    creator: "TryTools Maze Maker",
  });
  doc.addImage(
    canvas.toDataURL("image/jpeg", 0.95),
    "JPEG",
    0,
    0,
    spec.width,
    spec.height,
    undefined,
    "FAST"
  );
  doc.save(`${fileBase(settings.title)}-cover.pdf`);
}
