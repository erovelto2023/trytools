/** Money, totals, dates and names for the Invoice Generator. */

export type InvoiceCurrency = "USD" | "EUR" | "GBP" | "CAD" | "AUD";

export const INVOICE_CURRENCIES: { id: InvoiceCurrency; label: string; symbol: string }[] = [
  { id: "USD", label: "USD — US dollar", symbol: "$" },
  { id: "EUR", label: "EUR — Euro", symbol: "€" },
  { id: "GBP", label: "GBP — British pound", symbol: "£" },
  { id: "CAD", label: "CAD — Canadian dollar", symbol: "C$" },
  { id: "AUD", label: "AUD — Australian dollar", symbol: "A$" },
];

export type InvoiceLine = {
  description: string;
  quantity: number;
  price: number;
};

export type InvoiceParty = {
  name: string;
  email: string;
  address: string;
};

export type InvoiceData = {
  from: InvoiceParty;
  to: InvoiceParty;
  number: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  /** ISO date, YYYY-MM-DD. */
  due: string;
  currency: InvoiceCurrency;
  lines: InvoiceLine[];
  taxLabel: string;
  taxRate: number;
  notes: string;
};

/** Round to whole cents, half up. */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** The money for one line: quantity times unit price, to the cent. */
export function lineAmount(line: InvoiceLine): number {
  const quantity = Number.isFinite(line.quantity) ? line.quantity : 0;
  const price = Number.isFinite(line.price) ? line.price : 0;
  return roundMoney(quantity * price);
}

export function invoiceTotals(lines: InvoiceLine[], taxRate: number): { subtotal: number; tax: number; total: number } {
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + lineAmount(line), 0));
  const rate = Number.isFinite(taxRate) && taxRate > 0 ? taxRate : 0;
  const tax = roundMoney((subtotal * rate) / 100);
  return { subtotal, tax, total: roundMoney(subtotal + tax) };
}

export function currencySymbol(currency: InvoiceCurrency): string {
  return INVOICE_CURRENCIES.find((item) => item.id === currency)?.symbol ?? "$";
}

/** "$1,250.00", "€0.50", "-$12.00". */
export function formatMoney(value: number, currency: InvoiceCurrency): string {
  const safe = Number.isFinite(value) ? value : 0;
  const amount = Math.abs(safe).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${safe < 0 ? "-" : ""}${currencySymbol(currency)}${amount}`;
}

/** A quantity as short text: 2, 1.5, 0.25. */
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return String(roundMoney(value));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-17" becomes "17 Dec 2026". Empty or bad dates give "". */
export function formatInvoiceDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Add days to an ISO date. "2026-12-17" + 14 → "2026-12-31". */
export function addDays(iso: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return "";
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Today's local date as YYYY-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A safe PDF file name from the invoice number: "INV 001/A" → "INV-001-A.pdf". */
export function invoiceFileName(number: string): string {
  const clean = number
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${clean || "invoice"}.pdf`;
}
