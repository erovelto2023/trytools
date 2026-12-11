import Link from "next/link";
import { toolOpenTarget, type Tool } from "@/lib/tools";

function initialFor(name: string): string {
  const initial = name.trim().charAt(0).toUpperCase();
  return /^[A-Z]$/.test(initial) ? initial : "#";
}

function anchorFor(letter: string): string {
  return letter === "#" ? "az-other" : `az-${letter}`;
}

/**
 * Every tool in one alphabetical list. Each letter has a jump link, so a
 * visitor can reach any app from the home page without a search.
 */
export default function ToolAzIndex({ tools }: { tools: Tool[] }) {
  const groups = new Map<string, Tool[]>();

  [...tools]
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
    .forEach((tool) => {
      const letter = initialFor(tool.name);
      const group = groups.get(letter) ?? [];
      group.push(tool);
      groups.set(letter, group);
    });

  const ordered = [...groups.entries()].sort(([a], [b]) => {
    if (a === "#") return 1;
    if (b === "#") return -1;
    return a.localeCompare(b);
  });
  const present = new Set(groups.keys());
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  return (
    <div className="mt-7">
      <nav aria-label="Jump to a letter" className="flex flex-wrap gap-1">
        {alphabet.map((letter) =>
          present.has(letter) ? (
            <a
              key={letter}
              href={`#${anchorFor(letter)}`}
              className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white text-[11.5px] font-semibold text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              {letter}
            </a>
          ) : (
            <span
              key={letter}
              aria-disabled="true"
              title={`No tools start with ${letter}`}
              className="grid h-7 w-7 place-items-center rounded-md border border-dashed border-slate-200 text-[11.5px] font-semibold text-slate-300"
            >
              {letter}
            </span>
          )
        )}
        {present.has("#") && (
          <a
            href="#az-other"
            className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white text-[11.5px] font-semibold text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            #
          </a>
        )}
      </nav>

      <div className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {ordered.map(([letter, group]) => (
          <section key={letter} id={anchorFor(letter)} className="scroll-mt-24 break-inside-avoid">
            <h3 className="flex items-baseline gap-2 border-b border-slate-100 pb-1 text-[13px] font-semibold tracking-wide text-slate-900">
              {letter}
              <span className="text-[10.5px] font-normal text-slate-400">
                {group.length} {group.length === 1 ? "tool" : "tools"}
              </span>
            </h3>
            <ul className="mt-1.5 space-y-0.5">
              {group.map((tool) => {
                const { href, newTab } = toolOpenTarget(tool);
                const label = (
                  <>
                    <span className="min-w-0 truncate">{tool.name}</span>
                    <span className="ml-auto shrink-0 pl-2 text-[10px] text-slate-400">{tool.category}</span>
                  </>
                );
                return (
                  <li key={tool.slug}>
                    {newTab ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center rounded px-1 py-1 text-[12px] text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
                      >
                        {label}
                      </a>
                    ) : (
                      <Link
                        href={href}
                        className="flex items-center rounded px-1 py-1 text-[12px] text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
                      >
                        {label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
