"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { getTool, toolOpenTarget, type Tool } from "@/lib/tools";
import { ToolIcon } from "./ToolIcon";
import { RECENT_TOOLS_KEY } from "./tools/ToolRunner";

const ROW_CLASS =
  "group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-brand-200 hover:shadow-sm";

export default function RecentlyUsedTools() {
  const [recent, setRecent] = useState<Tool[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_TOOLS_KEY);
      const slugs: string[] = raw ? JSON.parse(raw) : [];
      setRecent(slugs.map((slug) => getTool(slug)).filter((tool): tool is Tool => Boolean(tool)).slice(0, 6));
    } catch {
      setRecent([]);
    }
  }, []);

  if (recent.length === 0) return null;

  return (
    <section>
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 text-slate-400" />
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Recently used</h2>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {recent.map((tool) => {
          const { href, newTab } = toolOpenTarget(tool);
          const body = (
            <>
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <ToolIcon name={tool.icon} className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium text-slate-800">{tool.name}</span>
                <span className="block text-[11px] text-slate-400">{tool.category}</span>
              </span>
            </>
          );

          return newTab ? (
            <a key={tool.slug} href={href} target="_blank" rel="noreferrer" className={ROW_CLASS}>
              {body}
            </a>
          ) : (
            <Link key={tool.slug} href={href} className={ROW_CLASS}>
              {body}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
