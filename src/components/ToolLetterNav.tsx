import Link from "next/link";

/**
 * A–Z jump links. A letter with no tools is dimmed and cannot be clicked.
 * Each link goes to the tool group for that letter.
 */
export default function ToolLetterNav({
  counts,
  hrefFor,
  active = "",
  showAll = false,
}: {
  counts: Record<string, number>;
  hrefFor: (letter: string) => string;
  active?: string;
  showAll?: boolean;
}) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const letters = counts["#"] ? [...alphabet, "#"] : alphabet;

  return (
    <nav aria-label="Tools by letter" className="flex flex-wrap items-center gap-1">
      {showAll && (
        <Link
          href={hrefFor("")}
          aria-current={active ? undefined : "true"}
          className={`mr-1 rounded-md border px-2 py-1 text-[10.5px] font-semibold transition ${
            active
              ? "border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700"
              : "border-slate-900 bg-slate-900 text-white"
          }`}
        >
          All
        </Link>
      )}
      {letters.map((letter) => {
        const count = counts[letter] ?? 0;
        if (!count) {
          return (
            <span
              key={letter}
              aria-disabled="true"
              title={`No tools start with ${letter}`}
              className="grid h-6 w-6 place-items-center rounded border border-dashed border-slate-200 text-[10.5px] font-semibold text-slate-300"
            >
              {letter}
            </span>
          );
        }
        return (
          <Link
            key={letter}
            href={hrefFor(letter)}
            aria-current={active === letter ? "true" : undefined}
            className={`grid h-6 w-6 place-items-center rounded border text-[10.5px] font-semibold transition ${
              active === letter
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            }`}
          >
            {letter}
          </Link>
        );
      })}
    </nav>
  );
}
