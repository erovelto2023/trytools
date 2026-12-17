/**
 * Page geometry for the Images to PDF tool. Page sizes are in PDF points
 * (1 pt = 1/72 inch).
 */

export const PT_PER_MM = 72 / 25.4;

const A4_W = 595.28;
const A4_H = 841.89;
const LETTER_W = 612;
const LETTER_H = 792;

export type ImagePdfPageId =
  | "a4-portrait"
  | "a4-landscape"
  | "letter-portrait"
  | "letter-landscape"
  | "match-image";

export const IMAGE_PDF_PAGES: { id: ImagePdfPageId; label: string; width: number; height: number }[] = [
  { id: "a4-portrait", label: "A4 portrait (210 × 297 mm)", width: A4_W, height: A4_H },
  { id: "a4-landscape", label: "A4 landscape (297 × 210 mm)", width: A4_H, height: A4_W },
  { id: "letter-portrait", label: "Letter portrait (8.5 × 11 in)", width: LETTER_W, height: LETTER_H },
  { id: "letter-landscape", label: "Letter landscape (11 × 8.5 in)", width: LETTER_H, height: LETTER_W },
  { id: "match-image", label: "Match each image", width: 0, height: 0 },
];

/** Image pixels are treated as 96 dpi: 1280 px becomes 960 pt (13.33 in). */
const PT_PER_PIXEL = 72 / 96;

/** The page size for one image. "match-image" makes the page the same shape as the picture. */
export function imagePdfPageSize(
  id: ImagePdfPageId,
  imageWidth: number,
  imageHeight: number
): { width: number; height: number } {
  if (id === "match-image") {
    return {
      width: Math.max(1, imageWidth) * PT_PER_PIXEL,
      height: Math.max(1, imageHeight) * PT_PER_PIXEL,
    };
  }
  const page = IMAGE_PDF_PAGES.find((item) => item.id === id) ?? IMAGE_PDF_PAGES[0];
  return { width: page.width, height: page.height };
}

/**
 * Where the picture sits on the page: centred, full shape kept, inside the
 * margin. The whole picture always shows.
 */
export function fitImageOnPage(
  pageWidth: number,
  pageHeight: number,
  imageWidth: number,
  imageHeight: number,
  marginPt: number
): { x: number; y: number; w: number; h: number } {
  const availableW = Math.max(1, pageWidth - marginPt * 2);
  const availableH = Math.max(1, pageHeight - marginPt * 2);
  const aspect = imageWidth > 0 && imageHeight > 0 ? imageWidth / imageHeight : 1;

  let w = availableW;
  let h = w / aspect;
  if (h > availableH) {
    h = availableH;
    w = h * aspect;
  }

  return { x: (pageWidth - w) / 2, y: (pageHeight - h) / 2, w, h };
}

/** Move one item to a new place in a list, for page reordering. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
