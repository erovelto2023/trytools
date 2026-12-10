"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Lock, X } from "lucide-react";

/** Buttons and links that save a file rather than change the result. */
const EXPORT_LABEL = /\b(download|export|print|pdf|png|jpe?g|svg)\b/i;
const SAVE_AS_FILE = /^save\s+(as\s+)?(a\s+)?(image|file|pdf|png|jpe?g|svg)\b/i;

/**
 * Lets everyone try the tool, but stops saving (PDF, image or print) when the
 * tool's rule blocks this viewer. Saving controls inside the tool are locked,
 * print and file downloads are caught, and an account or upgrade offer shows.
 */
export default function ExportGuard({
  allowed,
  blocked,
  needsPro,
  toolName,
  children,
}: {
  allowed: boolean;
  blocked: "guest" | "free" | null;
  /** True when even a free account cannot save, so the offer is Pro. */
  needsPro: boolean;
  toolName: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const areaRef = useRef<HTMLDivElement>(null);
  const isGuest = blocked !== "free";
  const forPro = needsPro;

  useEffect(() => {
    if (allowed) return;

    const area = areaRef.current;
    const locked: HTMLElement[] = [];

    function onExportClick(event: Event) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(true);
    }

    function lockControls() {
      if (!area) return;
      const controls = area.querySelectorAll<HTMLElement>("button, a[href]");
      controls.forEach((el) => {
        if (locked.includes(el)) return;
        const label = `${el.getAttribute("aria-label") ?? ""} ${el.textContent ?? ""}`.trim();
        if (!EXPORT_LABEL.test(label) && !SAVE_AS_FILE.test(label)) return;

        locked.push(el);
        el.dataset.ttSaveLocked = "1";
        el.setAttribute("aria-disabled", "true");
        el.setAttribute("title", "Saving needs an account");
        el.addEventListener("click", onExportClick, true);
      });
    }

    function onClickCapture(event: MouseEvent) {
      const target = event.target as Element | null;
      if (!target?.closest?.("a[download]")) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(true);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    const previousPrint = window.print;
    window.print = () => setOpen(true);

    document.addEventListener("click", onClickCapture, true);
    window.addEventListener("keydown", onKeyDown);

    lockControls();
    const observer = new MutationObserver(lockControls);
    if (area) observer.observe(area, { childList: true, subtree: true });

    return () => {
      document.removeEventListener("click", onClickCapture, true);
      window.removeEventListener("keydown", onKeyDown);
      window.print = previousPrint;
      observer.disconnect();
      locked.forEach((el) => {
        el.removeEventListener("click", onExportClick, true);
        delete el.dataset.ttSaveLocked;
        el.removeAttribute("aria-disabled");
        el.removeAttribute("title");
      });
    };
  }, [allowed]);

  if (allowed) return <div ref={areaRef}>{children}</div>;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold text-amber-900">
            {forPro ? "Saving needs Pro" : isGuest ? "Try every feature. Save with a free account." : "Saving comes with Pro"}
          </p>
          <p className="mt-0.5 text-[12px] leading-5 text-amber-800">
            {forPro
              ? `You can test all of ${toolName}. Saving a PDF or image needs a Pro plan.`
              : isGuest
                ? `You can test all of ${toolName}. To download a PDF or image, create a free account.`
                : `You can test all of ${toolName}. Downloading a PDF or image needs Pro.`}
          </p>
        </div>
        <Link
          href={forPro || !isGuest ? "/pricing" : "/register"}
          className="btn-primary !px-3.5 !py-2 text-[12px]"
        >
          {forPro || !isGuest ? "See Pro" : "Create free account"}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div ref={areaRef}>{children}</div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setOpen(false)}
            className="absolute inset-0 cursor-default bg-slate-900/50 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tt-save-title"
            className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute top-3 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>

            <h2 id="tt-save-title" className="mt-3 text-lg font-semibold tracking-tight text-slate-900">
              {forPro ? "Upgrade to Pro to save" : isGuest ? "Create a free account to save" : "Upgrade to save this file"}
            </h2>
            <p className="mt-1.5 text-[13px] leading-6 text-slate-600">
              {forPro
                ? `You tried ${toolName}. Saving PDFs and images needs Pro.`
                : isGuest
                  ? `You tried ${toolName}. A free account unlocks saving PDFs and images.`
                  : `${toolName} is open to you. Pro unlocks saving PDFs and images.`}
            </p>

            <div className="mt-5 grid gap-2">
              <Link href={forPro || !isGuest ? "/pricing" : "/register"} className="btn-primary">
                {forPro || !isGuest ? "See pricing" : "Create free account"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {(isGuest || forPro) && (
                <Link href="/login" className="btn-secondary">
                  Sign in
                </Link>
              )}
              <button type="button" onClick={() => setOpen(false)} className="btn-ghost text-[12px]">
                Keep testing
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
