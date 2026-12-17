/** Helpers for the PDF to Images tool. */

export type PdfImageFormat = "png" | "jpg";

export const PDF_DPI_OPTIONS = [
  { id: 72, label: "72 dpi — screen" },
  { id: 150, label: "150 dpi — standard" },
  { id: 300, label: "300 dpi — print" },
] as const;

export type PdfDpi = (typeof PDF_DPI_OPTIONS)[number]["id"];

/**
 * Pixel size of a PDF page drawn at a resolution. PDF pages measure in points:
 * 72 points make one inch, so 72 dpi keeps the points as pixels.
 */
export function pdfPagePixels(
  widthInPoints: number,
  heightInPoints: number,
  dpi: number
): { width: number; height: number } {
  const scale = (dpi > 0 ? dpi : 72) / 72;
  return {
    width: Math.max(1, Math.round(Math.max(1, widthInPoints) * scale)),
    height: Math.max(1, Math.round(Math.max(1, heightInPoints) * scale)),
  };
}

/** A clear file name for one page: "<stem>-page-01.png". */
export function pageImageName(
  stem: string,
  page: number,
  totalPages: number,
  format: PdfImageFormat
): string {
  const clean = stem.replace(/\.pdf$/i, "").trim() || "document";
  const width = Math.max(1, String(Math.max(1, totalPages)).length);
  const number = String(Math.max(1, page)).padStart(width, "0");
  return `${clean}-page-${number}.${format}`;
}
