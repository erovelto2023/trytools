import Link from "next/link";
import { ArrowRight, CalendarDays, FileText, Keyboard, Lock, Sparkles } from "lucide-react";

const DEMO = [
  { guess: "CRANE", marks: ["absent", "present", "absent", "correct", "absent"] as const },
  { guess: "SMILE", marks: ["correct", "absent", "present", "correct", "correct"] as const },
];

const tile: Record<string, string> = {
  correct: "border-[#16794a] bg-[#16794a] text-white",
  present: "border-[#f2c94c] bg-[#f2c94c] text-[#1f2937]",
  absent: "border-[#5b6675] bg-[#5b6675] text-white",
};

export default function WordGuessHome() {
  return (
    <div>
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-linear-to-br from-slate-50 via-white to-brand-50/60 px-5 py-9 sm:px-9 sm:py-12">
        <div className="pointer-events-none absolute -top-20 -right-14 h-56 w-56 rounded-full bg-brand-100/60 blur-3xl" />
        <div className="relative grid items-center gap-9 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white px-3 py-1 text-[10.5px] font-semibold tracking-wider text-brand-700 uppercase">
              <Sparkles className="h-3 w-3" aria-hidden="true" /> New word game
            </p>
            <h1 className="mt-4 max-w-xl text-3xl leading-tight font-semibold tracking-tight text-slate-900 sm:text-5xl">
              Six tries. One word.
              <span className="block text-brand-600">A fresh puzzle every day.</span>
            </h1>
            <p className="mt-4 max-w-lg text-[14.5px] leading-7 text-slate-600">
              Guess the hidden five-letter word. The daily answer is the same for every player on a
              Eastern date. Or make a private list from your own words and play as often as you like.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/word-guess/play/daily" className="btn-primary">
                <CalendarDays className="h-4 w-4" aria-hidden="true" /> Play today&apos;s puzzle
              </Link>
              <Link href="/word-guess/play/custom" className="btn-secondary">
                <FileText className="h-4 w-4" aria-hidden="true" /> Play with a word list
              </Link>
            </div>
            <p className="mt-3 text-[11.5px] text-slate-500">
              No account. No install. Your custom lists stay in your browser.
            </p>
          </div>

          <div className="mx-auto w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-wider text-brand-600 uppercase">
                Daily puzzle
              </span>
              <span className="text-[10px] text-slate-400">2 of 6</span>
            </div>
            <div className="space-y-1.5" aria-hidden="true">
              {DEMO.map((row) => (
                <div key={row.guess} className="grid grid-cols-5 gap-1.5">
                  {row.guess.split("").map((letter, index) => (
                    <span
                      key={`${row.guess}-${index}`}
                      className={`grid aspect-square place-items-center rounded-md border-2 text-sm font-bold ${tile[row.marks[index]]}`}
                    >
                      {letter}
                    </span>
                  ))}
                </div>
              ))}
              <div className="grid grid-cols-5 gap-1.5">
                {["S", "M", "I", "L", "E"].map((letter, index) => (
                  <span
                    key={letter}
                    className={`grid aspect-square place-items-center rounded-md border-2 text-sm font-bold ${
                      index === 4 ? "border-slate-400 text-slate-900" : "border-slate-200 text-slate-400"
                    }`}
                  >
                    {index === 4 ? letter : ""}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-[10.5px] text-slate-500">Pattern shared, answer hidden</span>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-700">
                <Lock className="h-3 w-3" aria-hidden="true" /> Private
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          {
            title: "Play the daily",
            body: "One curated word, six tries, the same for everyone on the Eastern date. Finish it once per browser.",
            href: "/word-guess/play/daily",
            cta: "Open daily puzzle",
          },
          {
            title: "Use your own words",
            body: "Paste a list or import a .txt or .csv file. Pick a length and 4–10 tries. Nothing is uploaded.",
            href: "/word-guess/lists/new",
            cta: "Create a list",
          },
          {
            title: "Keep a library",
            body: "Edit, duplicate, export, archive or delete lists. Everything stays in this browser.",
            href: "/word-guess/lists",
            cta: "Open my lists",
          },
        ].map((item) => (
          <Link
            key={item.title}
            href={item.href}
            className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-sm"
          >
            <h2 className="text-[15px] font-semibold text-slate-900">{item.title}</h2>
            <p className="mt-1.5 text-[12.5px] leading-6 text-slate-600">{item.body}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600">
              {item.cta}{" "}
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </section>

      <section className="mt-10 grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-[1fr_auto]">
        <div>
          <p className="text-[10.5px] font-semibold tracking-[0.18em] text-brand-600 uppercase">
            The rules
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Three colours, three clues</h2>
          <ul className="mt-3 space-y-2 text-[12.5px] leading-6 text-slate-600">
            <li>
              <strong className="font-semibold text-slate-900">Green with ✓</strong> — right letter,
              right place.
            </li>
            <li>
              <strong className="font-semibold text-slate-900">Yellow with ◆</strong> — the letter is
              in the word, but in another place.
            </li>
            <li>
              <strong className="font-semibold text-slate-900">Gray with ·</strong> — the word does
              not have that letter left.
            </li>
          </ul>
          <Link href="/word-guess/how-to-play" className="mt-4 inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-600 hover:underline">
            Read the full rules and keyboard help <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-2 self-center" aria-hidden="true">
          {[
            ["A", "correct", "✓"],
            ["B", "present", "◆"],
            ["C", "absent", "·"],
          ].map(([letter, mark, symbol]) => (
            <span
              key={letter}
              className={`relative grid h-14 w-14 place-items-center rounded-lg border-2 text-xl font-bold ${tile[mark]}`}
            >
              {letter}
              <span className="absolute top-0.5 right-1 text-[9px] opacity-80">{symbol}</span>
            </span>
          ))}
        </div>
      </section>

      <p className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11.5px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Keyboard className="h-3.5 w-3.5" aria-hidden="true" /> Physical and on-screen keyboard
        </span>
        <span aria-hidden="true">·</span>
        <span>Screen-reader announcements</span>
        <span aria-hidden="true">·</span>
        <Link href="/word-guess/privacy" className="font-medium text-brand-600 hover:underline">
          Privacy
        </Link>
      </p>
    </div>
  );
}
