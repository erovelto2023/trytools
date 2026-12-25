"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { parseSalesBrief, parseSavedPlan, type ConversationPlan, type SalesBrief } from "@/lib/sales-tools";

/** Browser storage keys shared by the five sales tools. */
export const SALES_BRIEF_KEY = "trytools-sales-brief";
export const SALES_PLAN_KEY = "trytools-sales-plan";

function firstLine(value: string, max: number): string {
  const line = value.split("\n")[0].trim();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/** Reads the customer brief saved by Customer Clarity Map. */
export function useSavedBrief(): SalesBrief | null {
  const [brief, setBrief] = useState<SalesBrief | null>(null);
  useEffect(() => {
    try {
      setBrief(parseSalesBrief(localStorage.getItem(SALES_BRIEF_KEY)));
    } catch {
      // The tool still works when browser storage is blocked.
    }
  }, []);
  return brief;
}

/** Reads the plan saved by Sales Conversation Planner. */
export function useSavedPlan(): ConversationPlan | null {
  const [plan, setPlan] = useState<ConversationPlan | null>(null);
  useEffect(() => {
    try {
      setPlan(parseSavedPlan(localStorage.getItem(SALES_PLAN_KEY)));
    } catch {
      // The tool still works when browser storage is blocked.
    }
  }, []);
  return plan;
}

/** A compact note that shows the saved customer brief in another sales tool. */
export function BriefNote({ brief }: { brief: SalesBrief | null }) {
  if (!brief) return null;
  return (
    <div
      aria-label="Saved customer brief"
      className="rounded-xl border border-brand-100 bg-brand-50/50 px-3.5 py-2.5 text-[12px] leading-5 text-slate-700"
    >
      <p>
        <span className="font-semibold text-slate-900">{brief.customer}</span>
        {brief.contact ? ` · ${brief.contact}` : ""}
      </p>
      {brief.businessGoals && <p className="mt-0.5 text-slate-600">Goal: {firstLine(brief.businessGoals, 160)}</p>}
      {brief.nextQuestion && <p className="mt-0.5 text-slate-600">Next question: {brief.nextQuestion}</p>}
      <p className="mt-0.5 text-[11px] text-slate-500">
        From your Customer Clarity Map.{" "}
        <Link href="/tools/customer-clarity-map" className="font-medium text-brand-700 underline">
          Edit brief
        </Link>
      </p>
    </div>
  );
}

/** Opens a hidden frame with standalone print HTML and shows the print dialog. */
export function printDocument(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
  frame.srcdoc = html;
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } finally {
      window.setTimeout(() => frame.remove(), 1000);
    }
  };
  document.body.appendChild(frame);
}
