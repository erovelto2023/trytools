"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import MassPageCanvas from "@/components/tools/MassPageCanvas";
import MassPageDesigner from "@/components/tools/MassPageDesigner";
import { seedPageElements } from "@/lib/mass-elimination/pageDesign";
import type { MassCustomFont, MassExtraPage } from "@/lib/mass-elimination/types";

type Props = {
  pages: MassExtraPage[];
  error?: string;
  variant?: "book" | "setup";
  accent: string;
  aspect: number;
  printWidth: number;
  fontFamily: string;
  fonts: MassCustomFont[];
  onAddFont: (font: MassCustomFont) => void;
  onRemoveFont: (id: string) => void;
  onAddPage: (placement: "front" | "back", kind: MassExtraPage["kind"]) => void;
  onUpdatePage: (id: string, patch: Partial<MassExtraPage>) => void;
  onMovePage: (id: string, direction: -1 | 1) => void;
  onRemovePage: (id: string) => void;
  onDuplicatePage: (id: string) => void;
};

export default function MassExtraPagesPanel({
  pages: extraPages,
  error,
  variant = "book",
  accent,
  aspect,
  printWidth,
  fontFamily,
  fonts,
  onAddFont,
  onRemoveFont,
  onAddPage,
  onUpdatePage,
  onMovePage,
  onRemovePage,
  onDuplicatePage,
}: Props) {
  const [designId, setDesignId] = useState<string | null>(null);
  const designPage = extraPages.find((page) => page.id === designId) ?? null;

  function openDesigner(page: MassExtraPage) {
    if ((page.elements ?? []).length === 0) {
      onUpdatePage(page.id, { elements: seedPageElements(page, accent) });
    }
    setDesignId(page.id);
  }

  return (
    <div
      className={
        variant === "setup"
          ? "rounded-xl border border-slate-200 bg-white p-4"
          : "border-t border-slate-100 p-5 sm:p-6"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
            Visual page builder
          </p>
          <h3 className="mt-1 text-lg font-semibold text-slate-900">Design your own pages</h3>
          <p className="mt-1 max-w-2xl text-[12px] text-slate-600">
            Add a page, then drag text, images, boxes and lines anywhere on it. Change the size,
            colour and type to make the page look the way you want. The puzzle pages stay fixed, so
            the page-number clues stay true.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
          {extraPages.length} extra {extraPages.length === 1 ? "page" : "pages"}
        </span>
      </div>
      {error ? (
        <p className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
          {error}
        </p>
      ) : null}
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {(["front", "back"] as const).map((placement) => {
          const pages = extraPages.filter((page) => page.placement === placement);
          return (
            <div key={placement} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
                  {placement} pages
                </p>
                <span className="text-[10px] text-slate-400">{pages.length}</span>
              </div>
              {pages.length === 0 ? (
                <p className="mt-2 text-[11px] text-slate-400">No extra pages.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {pages.map((page, index) => (
                    <div key={page.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-700">
                          {page.kind === "blank"
                            ? "Blank page"
                            : page.kind === "notes"
                              ? "Notes page"
                              : "Designed page"}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Move up"
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                            disabled={index === 0}
                            onClick={() => onMovePage(page.id, -1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Move down"
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                            disabled={index === pages.length - 1}
                            onClick={() => onMovePage(page.id, 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Duplicate page"
                            className="rounded p-1 text-slate-500 hover:bg-slate-100"
                            onClick={() => onDuplicatePage(page.id)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete page"
                            className="rounded p-1 text-rose-600 hover:bg-rose-50"
                            onClick={() => onRemovePage(page.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {page.kind === "notes" ? (
                        <input
                          aria-label="Page heading"
                          value={page.heading}
                          onChange={(event) =>
                            onUpdatePage(page.id, { heading: event.target.value })
                          }
                          placeholder="Notes"
                          className="mt-2 w-full rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-800 outline-none focus:border-amber-400"
                        />
                      ) : null}

                      {page.kind === "text" ? (
                        <button
                          type="button"
                          onClick={() => openDesigner(page)}
                          className="group mt-2 block w-full text-left"
                        >
                          <span className="mx-auto block w-full max-w-[190px] border border-slate-200 shadow-sm transition group-hover:border-amber-400">
                            <MassPageCanvas
                              elements={page.elements ?? []}
                              accent={accent}
                              aspect={aspect}
                              printWidth={printWidth}
                              fontFamily={fontFamily}
                              fonts={fonts}
                              background={page.background ?? ""}
                            />
                          </span>
                          <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-amber-800">
                            <Pencil className="h-3 w-3" />
                            {(page.elements ?? []).length > 0
                              ? "Edit design"
                              : "Open the page designer"}
                          </span>
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(["blank", "notes", "text"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => onAddPage(placement, kind)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-600 hover:border-amber-300 hover:bg-amber-50"
                  >
                    <Plus className="h-3 w-3" />
                    {kind === "blank" ? "Blank" : kind === "notes" ? "Notes" : "Designed page"}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[10px] text-slate-400">
        Front pages print after the cover. Back pages print after the back matter. The register,
        questions and answer key stay in their fixed order.
      </p>

      {designPage ? (
        <MassPageDesigner
          page={designPage}
          accent={accent}
          aspect={aspect}
          printWidth={printWidth}
          fontFamily={fontFamily}
          fonts={fonts}
          onAddFont={onAddFont}
          onRemoveFont={onRemoveFont}
          onBackground={(color) => onUpdatePage(designPage.id, { background: color })}
          onChange={(elements) => onUpdatePage(designPage.id, { elements })}
          onClose={() => setDesignId(null)}
        />
      ) : null}
    </div>
  );
}
