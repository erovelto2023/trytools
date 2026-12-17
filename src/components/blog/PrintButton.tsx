"use client";

import { Printer } from "lucide-react";

/** Opens the browser print window, where the reader can also save as PDF. */
export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-600 transition hover:border-brand-200 hover:text-brand-700"
    >
      <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print or save PDF
    </button>
  );
}
