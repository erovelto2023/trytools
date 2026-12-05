import type { Metadata } from "next";
import { Lightbulb, Sparkles } from "lucide-react";
import RequestToolForm from "./RequestToolForm";

export const metadata: Metadata = {
  title: "Request a tool",
  description:
    "Tell us which browser tool you need on TryTools. Describe what it should do and it goes straight to our inbox — no account required.",
  alternates: { canonical: "/request-tool" },
};

const steps = [
  {
    title: "Describe the tool",
    body: "What goes in, what comes out, and how you would use it day to day.",
  },
  {
    title: "It lands in the review queue",
    body: "Every request is saved to the admin dashboard, so nothing gets lost.",
  },
  {
    title: "We build the useful ones",
    body: "The most requested ideas get built next and appear in the tool library.",
  },
];

export default function RequestToolPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Tool requests</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Missing a tool? Ask for it.
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-slate-600">
          Every tool on TryTools started as someone&apos;s annoying little task. Tell me what you
          keep doing by hand and I&apos;ll look at building a free, browser-based version.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <RequestToolForm />

        <div className="space-y-5">
          <section className="rounded-3xl border border-slate-200 bg-slate-50/70 p-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold text-slate-900">How it works</h2>
            </div>
            <ol className="mt-5 space-y-4">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white text-[11px] font-semibold text-brand-600 ring-1 ring-slate-200 ring-inset">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-slate-800">{step.title}</p>
                    <p className="mt-0.5 text-[12px] leading-5 text-slate-500">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-slate-900">What makes a good request</h2>
            </div>
            <ul className="mt-4 space-y-2 text-[12px] leading-5 text-slate-600">
              <li>Name the job, not the technology: “split a PDF into pages”.</li>
              <li>Mention the format you start with and the one you need.</li>
              <li>Link to a tool that already does it well, if you know one.</li>
              <li>Say whether it must work offline or handle private files.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
