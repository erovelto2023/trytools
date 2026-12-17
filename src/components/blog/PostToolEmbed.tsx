"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, ChevronUp, Lock, Play } from "lucide-react";
import { ToolIcon } from "@/components/ToolIcon";
import ExportGuard from "@/components/tools/ExportGuard";

const ToolRunner = dynamic(() => import("@/components/tools/ToolRunner"), {
  loading: () => (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
      Loading tool…
    </div>
  ),
});

export type EmbedTool = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  /** True when this reader can open the tool. */
  open: boolean;
  /** Extra note shown when the tool is locked, such as "Pro members". */
  lockedLabel?: string;
  saveAllowed: boolean;
  saveBlocked: "guest" | "free" | null;
  needsPro: boolean;
};

/** Lets readers try a linked tool without leaving the post. */
export default function PostToolEmbed({ tool }: { tool: EmbedTool }) {
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-labelledby="post-tool-embed"
      className="mt-10 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50/60 print:hidden"
    >
      <div className="flex flex-wrap items-start gap-3 p-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <ToolIcon name={tool.icon} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p id="post-tool-embed" className="text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
            Try it here
          </p>
          <p className="mt-1 text-[15px] font-semibold tracking-tight text-slate-900">{tool.name}</p>
          <p className="mt-0.5 text-[12.5px] leading-5 text-slate-500">{tool.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tool.open ? (
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              className="btn-primary !px-4 !py-2 text-[12.5px]"
            >
              {open ? (
                <>
                  Hide tool <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" /> Open tool here
                </>
              )}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white">
              <Lock className="h-3 w-3" aria-hidden="true" /> {tool.lockedLabel || "Members only"}
            </span>
          )}
          <Link
            href={`/tools/${tool.slug}`}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:underline"
          >
            Full tool page <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {open && tool.open && (
        <div className="border-t border-slate-200 bg-white p-4 sm:p-5">
          <ExportGuard
            allowed={tool.saveAllowed}
            blocked={tool.saveBlocked}
            needsPro={tool.needsPro}
            toolName={tool.name}
          >
            <ToolRunner slug={tool.slug} />
          </ExportGuard>
        </div>
      )}
    </section>
  );
}
