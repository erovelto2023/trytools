import type { jsPDF } from "jspdf";

export type PrintPreset = "digital" | "kdp-6x9";
export type PrintPageBorder = "none" | "hairline" | "double";

export const KDP_TRIM_W = 6;
export const KDP_TRIM_H = 9;
export const KDP_BLEED = 0.125;

export type PrintDimensions = {
  pageW: number;
  pageH: number;
  trimW: number;
  trimH: number;
  bleed: number;
};

export function printDimensions(
  preset: PrintPreset | undefined,
  bleed: boolean | undefined,
  fallbackW: number,
  fallbackH: number
): PrintDimensions {
  const isKdp = preset === "kdp-6x9";
  const trimW = isKdp ? KDP_TRIM_W : fallbackW;
  const trimH = isKdp ? KDP_TRIM_H : fallbackH;
  const appliedBleed = isKdp && bleed !== false ? KDP_BLEED : 0;
  return {
    trimW,
    trimH,
    bleed: appliedBleed,
    // KDP bleed is only on the outside edge; the mirrored inside edge has none.
    pageW: trimW + appliedBleed,
    pageH: trimH + appliedBleed * 2,
  };
}

export function kdpGutterForPages(totalPages: number): number {
  if (totalPages <= 150) return 0.375;
  if (totalPages <= 300) return 0.5;
  if (totalPages <= 500) return 0.625;
  if (totalPages <= 700) return 0.75;
  return 0.875;
}

export type PrintPageMetrics = {
  trimX: number;
  trimY: number;
  left: number;
  rightEdge: number;
  top: number;
  contentBottom: number;
  contentW: number;
  folioY: number;
  frameLeft: number;
  frameTop: number;
  frameWidth: number;
  frameHeight: number;
};

/**
 * Mirrored print metrics. In KDP mode the inside gutter follows the page
 * parity, while the outside margin and head/foot margins remain fixed.
 */
export function printPageMetrics(options: {
  preset: PrintPreset | undefined;
  bleed: number;
  trimW: number;
  trimH: number;
  pageNo: number;
  totalPages: number;
  digitalMargin: number;
}): PrintPageMetrics {
  const { preset, bleed, trimW, trimH, pageNo, totalPages, digitalMargin } = options;
  const isKdp = preset === "kdp-6x9";
  const recto = pageNo % 2 === 1;
  const trimX = isKdp && bleed ? (recto ? 0 : bleed) : 0;
  const trimY = bleed;
  const gutter = isKdp ? kdpGutterForPages(totalPages) : digitalMargin;
  const outside = isKdp ? 0.5 : digitalMargin;
  const topBottom = isKdp ? 0.75 : digitalMargin;
  const leftInset = isKdp ? (recto ? gutter : outside) : digitalMargin;
  const rightInset = isKdp ? (recto ? outside : gutter) : digitalMargin;
  const left = trimX + leftInset;
  const rightEdge = trimX + trimW - rightInset;
  const top = trimY + topBottom;
  const contentBottom = trimY + trimH - topBottom;
  const frameInsetX = isKdp ? 0.3 : digitalMargin * 0.82;
  const frameInsetY = isKdp ? 0.62 : digitalMargin * 0.82;
  return {
    trimX,
    trimY,
    left,
    rightEdge,
    top,
    contentBottom,
    contentW: rightEdge - left,
    folioY: contentBottom + 0.36,
    frameLeft: trimX + frameInsetX,
    frameTop: trimY + frameInsetY,
    frameWidth: trimW - frameInsetX * 2,
    frameHeight: trimH - frameInsetY * 2,
  };
}

export function drawPrintBorder(
  doc: jsPDF,
  metrics: PrintPageMetrics,
  color: [number, number, number],
  border: PrintPageBorder | undefined
) {
  if (!border || border === "none") return;
  doc.setDrawColor(...color);
  doc.setLineWidth(border === "double" ? 0.02 : 0.009);
  doc.rect(metrics.frameLeft, metrics.frameTop, metrics.frameWidth, metrics.frameHeight, "S");
  if (border === "double") {
    const inner = 0.07;
    doc.setLineWidth(0.006);
    doc.rect(
      metrics.frameLeft + inner,
      metrics.frameTop + inner,
      metrics.frameWidth - inner * 2,
      metrics.frameHeight - inner * 2,
      "S"
    );
  }
}
