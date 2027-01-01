"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer, RotateCcw, Sparkles } from "lucide-react";
import { CopyButton, ErrorNote, Hint, Input, Select, Stat, ToolPanel } from "./ui";
import {
  EXAMPLE_ANSWERS,
  EXAMPLE_LABEL,
  PICKER_QUESTIONS,
  budgetLimitFor,
  decodeAnswers,
  encodeAnswers,
  normalizeAnswers,
  planText,
  rankOffers,
  salesToCover,
  startupEstimate,
  type PickerAnswers,
} from "@/lib/bizbox/picker";

function money(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return `$${safe.toLocaleString("en-US")}`;
}

export default function BusinessPicker() {
  const [answers, setAnswers] = useState<PickerAnswers>(() => normalizeAnswers(null));
  const [manualId, setManualId] = useState<string | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [isExample, setIsExample] = useState(false);
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("example")) {
      setAnswers(EXAMPLE_ANSWERS);
      setIsExample(true);
      return;
    }
    const code = params.get("a");
    if (code) setAnswers(decodeAnswers(code));
  }, []);

  const ranked = useMemo(() => rankOffers(answers), [answers]);
  const chosen = ranked.find((item) => item.offer.id === manualId) ?? ranked[0];
  const offer = chosen.offer;
  const typical = startupEstimate(offer);

  useEffect(() => {
    setAmounts({});
  }, [offer.id]);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("a", encodeAnswers(answers));
    setShareUrl(url.toString());
  }, [answers]);

  const planned = offer.costs.reduce((sum, item) => {
    const raw = amounts[item.name];
    const value = raw === undefined ? (item.low + item.high) / 2 : Number(raw) || 0;
    return sum + Math.max(0, value);
  }, 0);
  const budgetCap = budgetLimitFor(answers.budget);
  const sales = salesToCover(planned, offer.price);
  const text = useMemo(() => planText(offer, planned), [offer, planned]);

  function setAnswer(id: keyof PickerAnswers, value: string) {
    setAnswers((prev) => ({ ...prev, [id]: value }));
    setIsExample(false);
  }

  function loadExample() {
    setAnswers(EXAMPLE_ANSWERS);
    setManualId(null);
    setAmounts({});
    setIsExample(true);
  }

  function reset() {
    setAnswers(normalizeAnswers(null));
    setManualId(null);
    setAmounts({});
    setIsExample(false);
  }

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Business Picker Quiz + Startup Cost Calculator
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] leading-6 text-slate-500">
            Answer 8 questions. Get a ranked business pick, a 7-day plan, a startup cost you can
            edit and your first client message.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={loadExample} className="btn-secondary">
            <Sparkles className="h-4 w-4" aria-hidden="true" /> Load first example
          </button>
          <button type="button" onClick={reset} className="btn-secondary">
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Start fresh
          </button>
        </div>
      </div>

      {isExample && (
        <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-[12.5px] leading-5 text-brand-800">
          <strong className="font-semibold">{EXAMPLE_LABEL}.</strong> These answers show a full
          worked pick. Change any answer to see your own result.
        </div>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <section aria-label="Quiz questions" className="space-y-3">
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Your answers
          </h3>
          {PICKER_QUESTIONS.map((question, index) => (
            <Select
              key={question.id}
              label={`${index + 1}. ${question.question}`}
              hint={question.hint}
              value={answers[question.id]}
              onChange={(event) => setAnswer(question.id, event.target.value)}
              options={question.options.map((option) => ({
                value: option.value,
                label: option.label,
              }))}
            />
          ))}
        </section>

        <section aria-label="Your business plan" className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              Top pick
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-brand-900">{offer.name}</p>
            <p className="mt-1 text-[13px] leading-6 text-brand-800">{offer.tagline}</p>
            <p className="mt-2 text-[12px] leading-5 text-brand-700">
              <strong className="font-semibold">Who pays:</strong> {offer.whoPays}.{" "}
              <strong className="font-semibold">They get:</strong> {offer.outcome}.
            </p>
            {chosen.reasons.length > 0 && (
              <p className="mt-2 text-[11.5px] leading-5 text-brand-700">
                Why: {chosen.reasons.slice(0, 4).join(" · ")}.
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Typical startup" value={`${money(typical.low)}–${money(typical.high)}`} />
            <Stat label="Your plan" value={money(planned)} />
            <Stat label="First price" value={`${money(offer.price)} ${offer.priceNote}`} />
            <Stat label="Sales to cover your plan" value={sales} />
          </div>

          {planned > budgetCap && (
            <ErrorNote
              message={`Your plan is ${money(planned)}. Your budget answer covers up to ${money(budgetCap)}. Cut a line item or pick a cheaper offer.`}
            />
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Ranked picks
            </h3>
            <ol className="mt-2 space-y-2">
              {ranked.slice(0, 3).map((item, index) => (
                <li
                  key={item.offer.id}
                  className={`flex items-start justify-between gap-3 rounded-xl border px-3 py-2.5 ${
                    item.offer.id === offer.id
                      ? "border-brand-200 bg-brand-50/60"
                      : "border-slate-200"
                  }`}
                >
                  <div>
                    <p className="text-[13px] font-semibold text-slate-900">
                      {index + 1}. {item.offer.name}
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-5 text-slate-500">
                      {item.offer.tagline}
                    </p>
                  </div>
                  {item.offer.id === offer.id ? (
                    <span className="shrink-0 text-[11px] font-semibold text-brand-700">Selected</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setManualId(item.offer.id)}
                      className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] font-medium text-slate-700 transition hover:border-brand-200 hover:text-brand-700"
                    >
                      Use this plan
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Startup cost calculator
            </h3>
            <p className="mt-1 text-[12px] leading-5 text-slate-500">
              Change any amount to match your area and tools. Typical range: {money(typical.low)} to{" "}
              {money(typical.high)}.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {offer.costs.map((item) => (
                <Input
                  key={item.name}
                  label={item.name}
                  hint={item.note}
                  type="number"
                  min={0}
                  step="1"
                  value={
                    amounts[item.name] ?? String(Math.round((item.low + item.high) / 2))
                  }
                  onChange={(event) =>
                    setAmounts((prev) => ({ ...prev, [item.name]: event.target.value }))
                  }
                />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-3 text-[12.5px] text-slate-700">
              <span>
                Your total: <strong className="font-semibold text-slate-900">{money(planned)}</strong>
              </span>
              <span>
                {sales === 0
                  ? "Add a first price to see the sales you need."
                  : `About ${sales} ${sales === 1 ? "sale" : "sales"} at ${money(offer.price)} cover it.`}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              7-day starter plan
            </h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[12.5px] leading-6 text-slate-700">
              {offer.week.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                First client message
              </h3>
              <CopyButton value={offer.message} label="Copy message" />
            </div>
            <p className="mt-2 rounded-xl bg-slate-50 px-3.5 py-3 text-[12.5px] leading-6 text-slate-700">
              {offer.message}
            </p>
            <Hint>Replace the words in brackets before you send it.</Hint>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={text} label="Copy full plan" variant="primary" />
            <button type="button" onClick={() => window.print()} className="btn-secondary">
              <Printer className="h-4 w-4" aria-hidden="true" /> Print plan
            </button>
            {shareUrl && <CopyButton value={shareUrl} label="Copy share link" />}
          </div>
          <Hint>
            Your answers stay in this browser. The share link puts your answers in the web address.
          </Hint>
        </section>
      </div>
    </ToolPanel>
  );
}
