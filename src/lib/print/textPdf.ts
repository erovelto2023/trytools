/**
 * A small text-only PDF writer for printable tool pages.
 * Plain blocks, A4, page breaks and wrapping. No images, no remote fonts.
 */

export type PdfBlock =
  | { kind: "title"; text: string }
  | { kind: "meta"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string; muted?: boolean }
  | { kind: "list"; items: string[] }
  | { kind: "footer"; text: string };

const LEFT = 18;
const CONTENT = 174;
const TOP = 20;
const BOTTOM = 279;

export async function downloadTextPdf(
  blocks: PdfBlock[],
  fileName: string,
  docTitle: string,
  options?: { footerText?: string; creator?: string }
): Promise<void> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const doc = new JsPdf({ unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: docTitle, creator: options?.creator?.trim() || "TryTools" });

  let y = TOP;
  const breakIfNeeded = (height: number) => {
    if (y + height > BOTTOM) {
      doc.addPage();
      y = TOP;
    }
  };

  for (const block of blocks) {
    if (block.kind === "title") {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(17);
      doc.setTextColor(30, 41, 59);
      const lines = doc.splitTextToSize(block.text || "Untitled", CONTENT) as string[];
      lines.forEach((line) => {
        breakIfNeeded(8);
        doc.text(line, LEFT, y);
        y += 7.4;
      });
      y += 1.6;
    } else if (block.kind === "meta") {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      const lines = doc.splitTextToSize(block.text, CONTENT) as string[];
      lines.forEach((line) => {
        breakIfNeeded(5);
        doc.text(line, LEFT, y);
        y += 4.4;
      });
      y += 1.2;
    } else if (block.kind === "heading") {
      y += 3;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11.5);
      doc.setTextColor(30, 41, 59);
      const lines = doc.splitTextToSize(block.text, CONTENT) as string[];
      lines.forEach((line) => {
        breakIfNeeded(6);
        doc.text(line, LEFT, y);
        y += 5.4;
      });
      y += 0.8;
    } else if (block.kind === "paragraph") {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(block.muted ? 100 : 51, block.muted ? 116 : 65, block.muted ? 139 : 85);
      const lines = doc.splitTextToSize(block.text, CONTENT) as string[];
      lines.forEach((line) => {
        breakIfNeeded(5.4);
        doc.text(line, LEFT, y);
        y += 5.1;
      });
      y += 1.4;
    } else if (block.kind === "list") {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(51, 65, 85);
      block.items.forEach((item) => {
        const lines = doc.splitTextToSize(item, CONTENT - 5) as string[];
        lines.forEach((line, index) => {
          breakIfNeeded(5.4);
          if (index === 0) doc.text("\u2022", LEFT, y);
          doc.text(line, LEFT + 5, y);
          y += 5.1;
        });
        y += 0.8;
      });
      y += 1.2;
    } else {
      y += 3;
      breakIfNeeded(10);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(LEFT, y, LEFT + CONTENT, y);
      y += 4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      const lines = doc.splitTextToSize(block.text, CONTENT) as string[];
      lines.forEach((line) => {
        breakIfNeeded(4);
        doc.text(line, LEFT, y);
        y += 3.6;
      });
      y += 1.4;
    }
  }

  const footer = options?.footerText?.trim()
    ? `${options.footerText.trim()}  ·  Page `
    : "* TryTools *  Page ";
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`${footer}${page} of ${pages}`, LEFT + CONTENT, 288, { align: "right" });
  }

  doc.save(fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`);
}
