"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, ReceiptText, Trash2, Upload } from "lucide-react";
import {
  INVOICE_CURRENCIES,
  addDays,
  formatInvoiceDate,
  formatMoney,
  formatQuantity,
  invoiceFileName,
  invoiceTotals,
  lineAmount,
  todayIso,
  type InvoiceCurrency,
  type InvoiceData,
  type InvoiceLine,
} from "@/lib/invoice";
import { buildInvoicePdf } from "@/lib/invoicePdf";
import { DownloadLink, ErrorNote, Hint, Input, Select, TextArea, ToolPanel } from "./ui";
import { formatBytes } from "./ImageTools";

type FormLine = { id: string; description: string; quantity: string; price: string };

type Logo = {
  dataUrl: string;
  type: "PNG" | "JPEG";
  width: number;
  height: number;
  name: string;
};

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function blankLine(): FormLine {
  return { id: newId(), description: "", quantity: "1", price: "" };
}

function toNumber(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function InvoiceGenerator() {
  const [from, setFrom] = useState({ name: "", email: "", address: "" });
  const [to, setTo] = useState({ name: "", email: "", address: "" });
  const [number, setNumber] = useState("INV-001");
  const [date, setDate] = useState("");
  const [due, setDue] = useState("");
  const [currency, setCurrency] = useState<InvoiceCurrency>("USD");
  const [lines, setLines] = useState<FormLine[]>(() => [blankLine()]);
  const [taxLabel, setTaxLabel] = useState("Tax");
  const [taxRate, setTaxRate] = useState("0");
  const [notes, setNotes] = useState("Thank you for your business.");
  const [logo, setLogo] = useState<Logo | null>(null);
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const resultRef = useRef("");

  /* Dates start from today on the device, after the page loads. */
  useEffect(() => {
    const start = todayIso();
    setDate((current) => current || start);
    setDue((current) => current || addDays(start, 14));
  }, []);

  /* Any change makes the old PDF out of date. */
  useEffect(() => {
    if (!resultRef.current) return;
    URL.revokeObjectURL(resultRef.current);
    resultRef.current = "";
    setResult(null);
  }, [from, to, number, date, due, currency, lines, taxLabel, taxRate, notes, logo]);

  useEffect(() => {
    return () => {
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    };
  }, []);

  const numericLines: InvoiceLine[] = lines.map((line) => ({
    description: line.description,
    quantity: toNumber(line.quantity),
    price: toNumber(line.price),
  }));
  const activeLines = numericLines.filter((line) => line.description.trim() || line.price > 0);
  const rate = Math.max(0, toNumber(taxRate));
  const totals = invoiceTotals(activeLines, rate);
  const money = (value: number) => formatMoney(value, currency);

  function updateLine(id: string, patch: Partial<FormLine>) {
    setLines((previous) => previous.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  function removeLine(id: string) {
    setLines((previous) => {
      const next = previous.filter((line) => line.id !== id);
      return next.length ? next : [blankLine()];
    });
  }

  function chooseLogo(files: File[]) {
    const next = files[0];
    if (!next) return;
    setError("");
    if (next.type !== "image/png" && next.type !== "image/jpeg") {
      setError("The logo must be a PNG or JPG file.");
      return;
    }
    if (next.size > 2 * 1024 * 1024) {
      setError("The logo must be under 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const image = new Image();
      image.onload = () => {
        if (!image.naturalWidth || !image.naturalHeight) {
          setError("Could not read this logo.");
          return;
        }
        setLogo({
          dataUrl,
          type: next.type === "image/png" ? "PNG" : "JPEG",
          width: image.naturalWidth,
          height: image.naturalHeight,
          name: next.name,
        });
      };
      image.onerror = () => setError("Could not read this logo.");
      image.src = dataUrl;
    };
    reader.onerror = () => setError("Could not read this logo.");
    reader.readAsDataURL(next);
  }

  async function createInvoice() {
    if (busy) return;
    if (!activeLines.length) {
      setError("Add at least one item with a description or a price.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data: InvoiceData = {
        from,
        to,
        number,
        date,
        due,
        currency,
        lines: activeLines,
        taxLabel,
        taxRate: rate,
        notes,
      };
      const blob = await buildInvoicePdf(
        data,
        logo ? { dataUrl: logo.dataUrl, type: logo.type, width: logo.width, height: logo.height } : null
      );
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      const url = URL.createObjectURL(blob);
      resultRef.current = url;
      setResult({ url, size: blob.size });
    } catch (caught) {
      setError(
        (caught as Error).message
          ? `Could not make the PDF. ${(caught as Error).message}`
          : "Could not make the PDF. Try again."
      );
    } finally {
      setBusy(false);
    }
  }

  const sectionTitle = "text-[11px] font-semibold tracking-wider text-slate-500 uppercase";

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        {/* ---------------- Form ---------------- */}
        <div className="grid content-start gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="grid content-start gap-3 rounded-xl border border-slate-200 p-4">
              <h3 className={sectionTitle}>From — your business</h3>
              <Input
                label="Business name"
                aria-label="Business name"
                value={from.name}
                onChange={(event) => setFrom({ ...from, name: event.target.value })}
                placeholder="Northwind Studio"
              />
              <Input
                label="Email"
                aria-label="Business email"
                type="email"
                value={from.email}
                onChange={(event) => setFrom({ ...from, email: event.target.value })}
                placeholder="hello@northwind.example"
              />
              <TextArea
                label="Address"
                aria-label="Business address"
                rows={3}
                value={from.address}
                onChange={(event) => setFrom({ ...from, address: event.target.value })}
                placeholder={"12 Harbour Road\nBristol BS1 4AA"}
              />
              <div>
                <label className="label">Logo (PNG or JPG, optional)</label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="btn-secondary cursor-pointer !px-3 !py-1.5 text-[11.5px]">
                    <Upload className="h-3.5 w-3.5" />
                    {logo ? "Change logo" : "Choose logo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="hidden"
                      aria-label="Choose logo"
                      onChange={(event) => {
                        const files = [...(event.target.files ?? [])];
                        event.target.value = "";
                        chooseLogo(files);
                      }}
                    />
                  </label>
                  {logo && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logo.dataUrl}
                        alt="Logo preview"
                        className="h-9 max-w-24 rounded border border-slate-200 bg-white object-contain p-0.5"
                      />
                      <button
                        type="button"
                        onClick={() => setLogo(null)}
                        aria-label="Remove logo"
                        className="text-[11.5px] font-medium text-slate-500 transition hover:text-rose-600"
                      >
                        Remove
                      </button>
                    </>
                  )}
                </div>
              </div>
            </section>

            <section className="grid content-start gap-3 rounded-xl border border-slate-200 p-4">
              <h3 className={sectionTitle}>Bill to — your client</h3>
              <Input
                label="Client name"
                aria-label="Client name"
                value={to.name}
                onChange={(event) => setTo({ ...to, name: event.target.value })}
                placeholder="Acme Ltd"
              />
              <Input
                label="Email"
                aria-label="Client email"
                type="email"
                value={to.email}
                onChange={(event) => setTo({ ...to, email: event.target.value })}
                placeholder="accounts@acme.example"
              />
              <TextArea
                label="Address"
                aria-label="Client address"
                rows={3}
                value={to.address}
                onChange={(event) => setTo({ ...to, address: event.target.value })}
                placeholder={"4 Market Street\nLeeds LS1 2AB"}
              />
            </section>
          </div>

          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="Invoice number"
              aria-label="Invoice number"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              placeholder="INV-001"
            />
            <Input
              label="Issue date"
              aria-label="Issue date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
            <Input
              label="Due date"
              aria-label="Due date"
              type="date"
              value={due}
              onChange={(event) => setDue(event.target.value)}
            />
            <Select
              label="Currency"
              aria-label="Currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value as InvoiceCurrency)}
              options={INVOICE_CURRENCIES.map((item) => ({ value: item.id, label: item.label }))}
            />
          </section>

          <section className="grid gap-2">
            <h3 className={sectionTitle}>Items</h3>
            <div className="hidden gap-2 px-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase sm:grid sm:grid-cols-[minmax(0,1fr)_74px_104px_96px_36px]">
              <span>Description</span>
              <span className="text-right">Qty</span>
              <span className="text-right">Unit price</span>
              <span className="text-right">Amount</span>
              <span />
            </div>
            {lines.map((line, index) => {
              const amount = lineAmount({
                description: line.description,
                quantity: toNumber(line.quantity),
                price: toNumber(line.price),
              });
              return (
                <div
                  key={line.id}
                  className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_74px_104px_96px_36px]"
                >
                  <input
                    className="field"
                    aria-label={`Item ${index + 1} description`}
                    placeholder="Item or service"
                    value={line.description}
                    onChange={(event) => updateLine(line.id, { description: event.target.value })}
                  />
                  <input
                    className="field text-right"
                    aria-label={`Item ${index + 1} quantity`}
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) => updateLine(line.id, { quantity: event.target.value })}
                  />
                  <input
                    className="field text-right"
                    aria-label={`Item ${index + 1} unit price`}
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={line.price}
                    onChange={(event) => updateLine(line.id, { price: event.target.value })}
                  />
                  <p className="text-right text-[12px] font-medium text-slate-700">
                    {money(amount)}
                  </p>
                  <button
                    type="button"
                    aria-label={`Remove item ${index + 1}`}
                    title="Remove item"
                    onClick={() => removeLine(line.id)}
                    className="grid h-9 w-9 place-items-center justify-self-end rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-300 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
            <div>
              <button
                type="button"
                onClick={() => setLines((previous) => [...previous, blankLine()])}
                className="btn-secondary !px-3 !py-1.5 text-[11.5px]"
              >
                <Plus className="h-3.5 w-3.5" /> Add item
              </button>
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <Input
              label="Tax label"
              aria-label="Tax label"
              value={taxLabel}
              onChange={(event) => setTaxLabel(event.target.value)}
              placeholder="Tax, VAT or GST"
            />
            <Input
              label="Tax rate (%)"
              aria-label="Tax rate"
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              value={taxRate}
              onChange={(event) => setTaxRate(event.target.value)}
            />
            <div className="sm:col-span-2">
              <TextArea
                label="Notes"
                aria-label="Notes"
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Payment details or a short thank-you"
              />
            </div>
          </section>
        </div>

        {/* ---------------- Summary and preview ---------------- */}
        <div className="grid content-start gap-4 lg:sticky lg:top-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="space-y-1.5 text-[12.5px]">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-medium text-slate-800">{money(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">
                  {taxLabel.trim() || "Tax"} ({rate}%)
                </span>
                <span className="font-medium text-slate-800">{money(totals.tax)}</span>
              </div>
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-1.5 text-[14px]">
                <span className="font-semibold text-slate-900">Total</span>
                <span className="font-semibold text-slate-900">{money(totals.total)}</span>
              </div>
            </div>

            {error && (
              <div className="mt-3">
                <ErrorNote message={error} />
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void createInvoice()}
                disabled={busy}
                className="btn-primary"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ReceiptText className="h-4 w-4" />}
                {busy ? "Making the PDF…" : "Create invoice"}
              </button>
              {result && (
                <DownloadLink href={result.url} filename={invoiceFileName(number)} label="Download PDF" />
              )}
            </div>
            {result && (
              <p className="mt-2 text-[11.5px] text-slate-500">
                {invoiceFileName(number)} · {formatBytes(result.size)}
              </p>
            )}
            <Hint>Nothing is uploaded. The PDF is built on your device.</Hint>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Preview
            </p>
            <div
              className="rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm"
              aria-label="Invoice preview"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  {logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logo.dataUrl}
                      alt=""
                      className="max-h-10 max-w-[90px] shrink-0 object-contain"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold">
                      {from.name.trim() || "Your business"}
                    </p>
                    {from.email.trim() && (
                      <p className="truncate text-[9px] text-slate-500">{from.email.trim()}</p>
                    )}
                    {from.address.trim() && (
                      <p className="text-[9px] leading-3.5 whitespace-pre-line text-slate-500">
                        {from.address.trim()}
                      </p>
                    )}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[14px] font-semibold tracking-wide">INVOICE</p>
                  {number.trim() && <p className="text-[8.5px] text-slate-500">No. {number.trim()}</p>}
                  {formatInvoiceDate(date) && (
                    <p className="text-[8.5px] text-slate-500">Issued {formatInvoiceDate(date)}</p>
                  )}
                  {formatInvoiceDate(due) && (
                    <p className="text-[8.5px] text-slate-500">Due {formatInvoiceDate(due)}</p>
                  )}
                </div>
              </div>

              <div className="mt-3 border-t border-slate-200 pt-3">
                <p className="text-[7.5px] font-semibold tracking-wider text-slate-500 uppercase">
                  Bill to
                </p>
                <p className="text-[10px] font-medium">{to.name.trim() || "Client"}</p>
                {to.email.trim() && (
                  <p className="text-[8.5px] text-slate-500">{to.email.trim()}</p>
                )}
                {to.address.trim() && (
                  <p className="text-[8.5px] leading-3.5 whitespace-pre-line text-slate-500">
                    {to.address.trim()}
                  </p>
                )}
              </div>

              <table className="mt-3 w-full text-[8.5px]">
                <thead>
                  <tr className="bg-slate-100 text-[7px] tracking-wider text-slate-500 uppercase">
                    <th className="py-1 pl-1.5 text-left font-semibold">Description</th>
                    <th className="py-1 text-right font-semibold">Qty</th>
                    <th className="py-1 text-right font-semibold">Price</th>
                    <th className="py-1 pr-1.5 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {activeLines.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-2 pl-1.5 text-slate-400 italic">
                        No items yet
                      </td>
                    </tr>
                  ) : (
                    activeLines.map((line, index) => (
                      <tr key={index} className="border-b border-slate-100">
                        <td className="py-1 pr-2 pl-1.5 break-words">
                          {line.description.trim() || "Item"}
                        </td>
                        <td className="py-1 text-right align-top">{formatQuantity(line.quantity)}</td>
                        <td className="py-1 text-right align-top whitespace-nowrap">
                          {money(line.price)}
                        </td>
                        <td className="py-1 pr-1.5 text-right align-top font-medium whitespace-nowrap">
                          {money(lineAmount(line))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="mt-2 ml-auto w-40 space-y-0.5 text-[8.5px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span>{money(totals.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    {taxLabel.trim() || "Tax"} ({rate}%)
                  </span>
                  <span>{money(totals.tax)}</span>
                </div>
                <div className="flex justify-between bg-slate-900 px-1.5 py-1 text-white">
                  <span className="font-semibold">Total</span>
                  <span className="font-semibold">{money(totals.total)}</span>
                </div>
              </div>

              {notes.trim() && (
                <div className="mt-3 border-t border-slate-100 pt-2">
                  <p className="text-[7.5px] font-semibold tracking-wider text-slate-500 uppercase">
                    Notes
                  </p>
                  <p className="text-[8.5px] leading-3.5 whitespace-pre-line text-slate-500">
                    {notes.trim()}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

export default InvoiceGenerator;
