import type { Metadata } from "next";
import Link from "next/link";
import DailyGame from "@/components/word-guess/DailyGame";

export const metadata: Metadata = {
  title: "Today's daily puzzle",
  description:
    "Guess the shared five-letter word in six tries. The answer is the same for everyone on an Eastern date.",
};

export default function DailyPage() {
  return (
    <>
      <DailyGame />
      <section className="mx-auto mt-10 grid max-w-2xl gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[10.5px] font-semibold tracking-wider text-brand-600 uppercase">Shared</p>
          <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
            One answer for every player. The day changes at midnight Eastern time, not at your local clock.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[10.5px] font-semibold tracking-wider text-brand-600 uppercase">Private</p>
          <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
            Your guessed words stay in this browser. Only the count is checked.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[10.5px] font-semibold tracking-wider text-brand-600 uppercase">No account</p>
          <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
            Play at once. Nothing asks for an email or a sign-in.
          </p>
        </div>
      </section>
      <p className="mx-auto mt-6 max-w-2xl text-center text-[11.5px] text-slate-400">
        Want your own words?{" "}
        <Link href="/word-guess/play/custom" className="font-medium text-brand-600 hover:underline">
          Play with a word list
        </Link>
        . Lists stay on your device.
      </p>
      <p className="mx-auto mt-3 max-w-2xl text-center text-[11.5px] text-slate-400">
        See today&apos;s card deal and the boards on the{" "}
        <Link href="/daily" className="font-medium text-brand-600 hover:underline">
          daily challenge page
        </Link>
        .
      </p>
    </>
  );
}
