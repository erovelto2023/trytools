import type { MassBookDesign, MassEliminationBook } from "./types";

/**
 * The front cover drawn on a canvas at 300 DPI, so the PNG is ready for a
 * store listing or a quick proof. The PDF remains the print master.
 */
const DPI = 300;
const PT = DPI / 72;

function clean(value: string): string {
  return String(value)
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00b7/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"');
}

function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

function bodyFamily(design: MassBookDesign): string {
  if (design.bodyFont === "sans") return '"Helvetica", Arial, sans-serif';
  if (design.bodyFont === "typewriter") return '"Courier New", Courier, monospace';
  return '"Times New Roman", Times, serif';
}

function accentOf(design: MassBookDesign): string {
  return design.grayscale ? "#585858" : design.accentColor;
}

function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = clean(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (!current || context.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines.slice(0, maxLines);
}

function trimSize(design: MassBookDesign): { width: number; height: number } {
  return design.printPreset === "kdp-6x9" ? { width: 6, height: 9 } : { width: 8.5, height: 11 };
}

function setFont(
  context: CanvasRenderingContext2D,
  family: string,
  sizePt: number,
  style: "normal" | "bold" | "italic" = "normal"
): void {
  const weight = style === "bold" ? "bold" : "normal";
  const slant = style === "italic" ? "italic" : "normal";
  context.font = `${slant} ${weight} ${sizePt * PT}px ${family}`;
}

export async function massEliminationCoverPng(book: MassEliminationBook): Promise<Blob> {
  const design = book.settings.design;
  const trim = trimSize(design);
  const width = Math.round(trim.width * DPI);
  const height = Math.round(trim.height * DPI);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw the cover image.");

  const inch = (value: number) => value * DPI;
  const accent = accentOf(design);
  const sans = '"Helvetica", Arial, sans-serif';
  const body = bodyFamily(design);
  const modern = design.coverStyle === "modern";

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);

  // Frame, as on the printed front cover.
  if (modern) {
    context.fillStyle = accent;
    context.fillRect(inch(0.3), inch(0.55), inch(0.09), height - inch(1.1));
  } else if (design.coverStyle === "classic") {
    context.strokeStyle = accent;
    context.lineWidth = inch(0.022);
    context.strokeRect(inch(0.38), inch(0.38), width - inch(0.76), height - inch(0.76));
    context.lineWidth = inch(0.007);
    context.strokeRect(inch(0.46), inch(0.46), width - inch(0.92), height - inch(0.92));
  } else {
    context.strokeStyle = accent;
    context.lineWidth = inch(0.008);
    context.strokeRect(inch(0.5), inch(0.5), width - inch(1), height - inch(1));
  }

  const textX = modern ? inch(0.62) : width / 2;
  const maxWidth = modern ? width - inch(1.1) : width - inch(1);
  context.textAlign = modern ? "left" : "center";

  context.fillStyle = accent;
  setFont(context, sans, 9.5, "bold");
  context.fillText("MASS ELIMINATION MYSTERY", textX, inch(trim.height * 0.11));

  // Same vertical rhythm as the printed cover, so the PNG and the PDF agree.
  const titleTop = inch(trim.height * (modern ? 0.24 : 0.29));
  // Shrink a long title until it fits in five lines, so no word is lost.
  const titleSizes = [32, 29, 26, 23, 20, 17];
  let titleSize = titleSizes[titleSizes.length - 1];
  let titleLines: string[] = [];
  for (const size of titleSizes) {
    setFont(context, body, size, "bold");
    titleSize = size;
    titleLines = wrapText(context, book.title, maxWidth, 8);
    if (titleLines.length <= 5) break;
  }
  context.fillStyle = "#201c18";
  const titleStep = titleSize * PT * 1.21;
  titleLines.forEach((line, index) => {
    context.fillText(line, textX, titleTop + index * titleStep);
  });
  const titleBottom = titleTop + Math.max(0, titleLines.length - 1) * titleStep;

  // Long titles push the rest of the block down, so nothing overlaps.
  setFont(context, body, 14, "italic");
  context.fillStyle = "#5a5044";
  const subtitleLines = wrapText(
    context,
    book.subtitle || "A mass elimination mystery",
    maxWidth,
    3
  );
  const subtitleTop = Math.max(
    inch(trim.height * (modern ? 0.5 : 0.55)),
    titleBottom + inch(0.38)
  );
  subtitleLines.forEach((line, index) => {
    context.fillText(line, textX, subtitleTop + index * inch(0.24));
  });
  const subtitleBottom = subtitleTop + Math.max(0, subtitleLines.length - 1) * inch(0.24);

  const ruleY = Math.max(
    inch(trim.height * (modern ? 0.58 : 0.665)),
    subtitleBottom + inch(0.3)
  );
  const ruleHalf = maxWidth * 0.32;
  context.strokeStyle = accent;
  context.lineWidth = inch(0.018);
  context.beginPath();
  context.moveTo(modern ? textX : width / 2 - ruleHalf, ruleY);
  context.lineTo(modern ? textX + ruleHalf * 2 : width / 2 + ruleHalf, ruleY);
  context.stroke();

  setFont(context, sans, 8.5);
  context.fillStyle = "#5a5044";
  const statsY = Math.max(inch(trim.height * (modern ? 0.64 : 0.725)), ruleY + inch(0.36));
  context.fillText(
    `${formatNumber(book.quality.totals.candidates)} names · ${book.pages.length} pages · ${book.clues.length} questions`,
    textX,
    statsY
  );

  setFont(context, body, 11.5, "italic");
  context.fillStyle = "#5a5044";
  const taglineTop = Math.max(inch(trim.height * (modern ? 0.7 : 0.785)), statsY + inch(0.4));
  wrapText(
    context,
    design.coverTagline || "Every clue is a fact. One name is left standing.",
    maxWidth,
    2
  ).forEach((line, index) => {
    context.fillText(line, textX, taglineTop + index * inch(0.2));
  });

  setFont(context, body, 12);
  context.fillStyle = "#201c18";
  context.fillText(clean(book.author || "TryTools Press"), textX, height - inch(0.85));

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The cover image could not be saved."));
    }, "image/png");
  });
}

export async function downloadMassEliminationCoverPng(book: MassEliminationBook): Promise<void> {
  const blob = await massEliminationCoverPng(book);
  const url = URL.createObjectURL(blob);
  const base = (book.title || "mass-elimination-mystery")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  const link = document.createElement("a");
  link.href = url;
  link.download = `${base || "mass-elimination-mystery"}-cover.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
