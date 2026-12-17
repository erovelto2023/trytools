/**
 * Draws a clean A4 invoice with jsPDF. Text stays real text, so the PDF can
 * be searched and copied. Long invoices carry on to a second page.
 */

import type { jsPDF } from "jspdf";
import {
  formatInvoiceDate,
  formatMoney,
  formatQuantity,
  invoiceTotals,
  lineAmount,
  type InvoiceData,
} from "./invoice";

export type InvoiceLogo = {
  dataUrl: string;
  type: "PNG" | "JPEG";
  width: number;
  height: number;
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

const DARK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [100, 116, 139];
const SOFT: [number, number, number] = [71, 85, 105];
const LINE: [number, number, number] = [226, 232, 240];
const BAND: [number, number, number] = [241, 245, 249];
const WHITE: [number, number, number] = [255, 255, 255];

function clip(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && doc.getTextWidth(`${cut}…`) > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function fitLogo(logo: InvoiceLogo, maxW: number, maxH: number): { width: number; height: number } {
  const aspect = logo.width / logo.height;
  if (aspect >= maxW / maxH) return { width: maxW, height: maxW / aspect };
  return { width: maxH * aspect, height: maxH };
}

export async function buildInvoicePdf(data: InvoiceData, logo: InvoiceLogo | null): Promise<Blob> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const doc = new JsPdf({ unit: "pt", format: "a4", compress: true });
  doc.setProperties({ title: `Invoice ${data.number.trim()}`.trim(), creator: "TryTools" });

  const money = (value: number) => formatMoney(value, data.currency);

  /* ---------- Header: logo and business on the left, INVOICE on the right ---------- */
  let headerBottom = MARGIN;
  let nameX = MARGIN;
  if (logo && logo.width > 0 && logo.height > 0) {
    const box = fitLogo(logo, 110, 54);
    doc.addImage(logo.dataUrl, logo.type, MARGIN, MARGIN, box.width, box.height);
    nameX = MARGIN + box.width + 14;
    headerBottom = MARGIN + box.height;
  }

  const nameMax = Math.max(80, PAGE_W - MARGIN - 170 - nameX);
  let leftY = MARGIN + 14;
  if (data.from.name.trim()) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(...DARK);
    doc.text(clip(doc, data.from.name.trim(), nameMax), nameX, leftY);
    headerBottom = Math.max(headerBottom, leftY + 3);
    leftY += 15;
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  const fromLines = [
    ...(data.from.email.trim() ? [data.from.email.trim()] : []),
    ...data.from.address.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
  ];
  for (const line of fromLines) {
    doc.text(clip(doc, line, nameMax), nameX, leftY);
    leftY += 12.5;
    headerBottom = Math.max(headerBottom, leftY);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...DARK);
  doc.text("INVOICE", PAGE_W - MARGIN, MARGIN + 20, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  let rightY = MARGIN + 38;
  const metaLines = [
    data.number.trim() ? `No. ${data.number.trim()}` : "",
    formatInvoiceDate(data.date) ? `Issued ${formatInvoiceDate(data.date)}` : "",
    formatInvoiceDate(data.due) ? `Due ${formatInvoiceDate(data.due)}` : "",
  ].filter(Boolean);
  for (const line of metaLines) {
    doc.text(line, PAGE_W - MARGIN, rightY, { align: "right" });
    rightY += 12.5;
    headerBottom = Math.max(headerBottom, rightY);
  }
  headerBottom = Math.max(headerBottom, MARGIN + 64);

  let y = headerBottom + 10;
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.75);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);

  /* ---------- Bill to ---------- */
  y += 24;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("BILL TO", MARGIN, y);
  y += 15;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...DARK);
  doc.text(clip(doc, data.to.name.trim() || "Client", CONTENT_W - 40), MARGIN, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  const toLines = [
    ...(data.to.email.trim() ? [data.to.email.trim()] : []),
    ...data.to.address.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
  ];
  for (const line of toLines) {
    doc.text(clip(doc, line, CONTENT_W - 40), MARGIN, y);
    y += 12.5;
  }

  /* ---------- Items table ---------- */
  y += 16;
  const amountRight = PAGE_W - MARGIN - 10;
  const priceRight = amountRight - 92;
  const qtyRight = priceRight - 84;
  const descLeft = MARGIN + 10;
  const descWidth = qtyRight - 58 - descLeft;

  const tableHead = () => {
    doc.setFillColor(...BAND);
    doc.rect(MARGIN, y, CONTENT_W, 24, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("DESCRIPTION", descLeft, y + 15.5);
    doc.text("QTY", qtyRight, y + 15.5, { align: "right" });
    doc.text("UNIT PRICE", priceRight, y + 15.5, { align: "right" });
    doc.text("AMOUNT", amountRight, y + 15.5, { align: "right" });
    y += 24;
  };
  tableHead();

  const lines = data.lines.filter((line) => line.description.trim() || line.price > 0);
  if (!lines.length) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED);
    doc.text("No items", descLeft, y + 16);
    y += 26;
  }

  for (const line of lines) {
    const wrapped = doc.splitTextToSize(line.description.trim() || "Item", descWidth) as string[];
    const rowH = Math.max(24, wrapped.length * 12 + 12);
    if (y + rowH > PAGE_H - 90) {
      doc.addPage();
      y = MARGIN;
      tableHead();
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...DARK);
    wrapped.forEach((text, index) => doc.text(text, descLeft, y + 15 + index * 12));
    doc.setTextColor(...MUTED);
    doc.text(formatQuantity(line.quantity), qtyRight, y + 15, { align: "right" });
    doc.text(money(line.price), priceRight, y + 15, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK);
    doc.text(money(lineAmount(line)), amountRight, y + 15, { align: "right" });
    y += rowH;
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.6);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  }

  /* ---------- Totals ---------- */
  const totals = invoiceTotals(lines, data.taxRate);
  const rate = Number.isFinite(data.taxRate) && data.taxRate > 0 ? data.taxRate : 0;
  if (y + 130 > PAGE_H - 60) {
    doc.addPage();
    y = MARGIN;
  }
  y += 18;
  const boxW = 210;
  const boxLeft = PAGE_W - MARGIN - boxW;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  doc.text("Subtotal", boxLeft + 8, y + 12);
  doc.setTextColor(...DARK);
  doc.text(money(totals.subtotal), PAGE_W - MARGIN - 8, y + 12, { align: "right" });
  y += 16;
  doc.setTextColor(...MUTED);
  doc.text(`${data.taxLabel.trim() || "Tax"} (${rate}%)`, boxLeft + 8, y + 12);
  doc.setTextColor(...DARK);
  doc.text(money(totals.tax), PAGE_W - MARGIN - 8, y + 12, { align: "right" });
  y += 18;

  doc.setFillColor(...DARK);
  doc.rect(boxLeft, y, boxW, 30, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...WHITE);
  doc.text("Total", boxLeft + 8, y + 19);
  doc.setFontSize(11.5);
  doc.text(money(totals.total), PAGE_W - MARGIN - 8, y + 19.5, { align: "right" });
  y += 30;

  /* ---------- Notes ---------- */
  const notes = data.notes.trim();
  if (notes) {
    y += 26;
    if (y + 40 > PAGE_H - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("NOTES", MARGIN, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...SOFT);
    const wrapped = doc.splitTextToSize(notes, CONTENT_W - 180) as string[];
    for (const text of wrapped) {
      if (y > PAGE_H - MARGIN - 4) {
        doc.addPage();
        y = MARGIN;
      }
      doc.text(text, MARGIN, y + 4);
      y += 13;
    }
  }

  return doc.output("blob");
}
