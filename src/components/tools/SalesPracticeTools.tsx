"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Download, Lightbulb, Printer, RotateCcw, Save, Trash2, X } from "lucide-react";
import {
  CLARITY_FIELDS,
  CLARITY_SECTIONS,
  DEFAULT_CLARITY,
  MAX_REVIEW_HISTORY,
  OBJECTION_SCENARIOS,
  RESEARCH_QUESTIONS,
  REVIEW_SCALE,
  REVIEW_STAGES,
  briefFromClarity,
  buildClarityMarkdown,
  buildClarityPrintHtml,
  buildCustomObjectionScenario,
  clarityCompleteness,
  clarityFileName,
  customerFollowUp,
  evaluateObjectionReply,
  findObjectionScenario,
  historyToCsv,
  nextObjectionId,
  objectionFeedbackText,
  parseObjectionHistory,
  parseReviewHistory,
  planLinesByStage,
  practiceScenarioForStage,
  recordObjectionResult,
  reviewToText,
  sanitizeClarityMap,
  scanTranscript,
  summarizeReview,
  type ClarityMap,
  type ObjectionEvaluation,
  type ObjectionHistory,
  type ObjectionId,
  type ReviewHistoryEntry,
  type SalesStageId,
} from "@/lib/sales-tools";
import { CopyButton, Hint, Input, Segmented, SplitLayout, Stat, TextArea, ToolPanel } from "./ui";
import { BriefNote, SALES_BRIEF_KEY, printDocument, useSavedBrief, useSavedPlan } from "./sales-shared";

const sectionTitle = "text-[11px] font-semibold tracking-wider text-slate-500 uppercase";
const REVIEW_HISTORY_KEY = "trytools-meeting-mirror-history";
const OBJECTION_HISTORY_KEY = "trytools-objection-history";

/** Starts a browser download for a Blob without leaving the page. */
function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ------------------------------------------------------------------ */
/* Objection Rehearsal                                                 */
/* ------------------------------------------------------------------ */

export function ObjectionRehearsal() {
  const brief = useSavedBrief();
  const [scenarioId, setScenarioId] = useState<ObjectionId>("price");
  const [reply, setReply] = useState("");
  const [evaluation, setEvaluation] = useState<ObjectionEvaluation | null>(null);
  const [showModel, setShowModel] = useState(false);
  const [scores, setScores] = useState<number[]>([]);
  const [history, setHistory] = useState<ObjectionHistory>({});
  const [customName, setCustomName] = useState("");
  const [customObjection, setCustomObjection] = useState("");
  const [customOutcome, setCustomOutcome] = useState("");

  useEffect(() => {
    try {
      setHistory(parseObjectionHistory(localStorage.getItem(OBJECTION_HISTORY_KEY)));
    } catch {
      // Saved practice records are optional.
    }
    const wanted = new URLSearchParams(window.location.search).get("scenario");
    if (wanted && OBJECTION_SCENARIOS.some((item) => item.id === wanted)) {
      setScenarioId(wanted as ObjectionId);
    }
  }, []);

  const isCustom = scenarioId === "custom";
  const customScenario = useMemo(
    () =>
      isCustom
        ? buildCustomObjectionScenario({ name: customName, objection: customObjection, outcome: customOutcome })
        : null,
    [isCustom, customName, customObjection, customOutcome]
  );
  const scenario = isCustom ? customScenario : findObjectionScenario(scenarioId);
  const record = history[scenarioId];
  const customerLine =
    evaluation && scenario ? customerFollowUp(scenario, evaluation.score) : scenario ? scenario.opener : "";
  const average = scores.length > 0 ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
  const wordCount = reply.trim() ? reply.trim().split(/\s+/).length : 0;

  function changeScenario(id: string) {
    setScenarioId(id as ObjectionId);
    setReply("");
    setEvaluation(null);
    setShowModel(false);
    if (id === "custom") {
      if (!customName && brief?.contact) setCustomName(brief.contact.split(",")[0].trim().slice(0, 60));
      if (!customOutcome && brief?.businessGoals) {
        setCustomOutcome((brief.businessGoals.split("\n")[0] ?? "").trim().slice(0, 160));
      }
    }
  }

  function submitReply() {
    const text = reply.trim();
    if (!text || !scenario) return;
    const result = evaluateObjectionReply(text, scenario);
    setEvaluation(result);
    setShowModel(false);
    setScores((prev) => [...prev, result.score]);
    const nextHistory = recordObjectionResult(history, scenarioId, result.score);
    setHistory(nextHistory);
    try {
      localStorage.setItem(OBJECTION_HISTORY_KEY, JSON.stringify(nextHistory));
    } catch {
      // The record is still kept for this visit.
    }
  }

  function nextRound() {
    changeScenario(nextObjectionId(isCustom ? "politics" : scenarioId));
  }

  return (
    <ToolPanel>
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Choose an objection"
            options={[
              ...OBJECTION_SCENARIOS.map((item) => ({ value: item.id, label: item.label })),
              { value: "custom", label: "Your own" },
            ]}
            value={scenarioId}
            onChange={changeScenario}
          />
          {(scores.length > 0 || record) && (
            <div className="text-[12px] leading-5 text-slate-500 sm:text-right">
              {scores.length > 0 && (
                <p>
                  Rounds: {scores.length} · Average: {average}/100
                </p>
              )}
              {record && (
                <p>
                  Best for this objection: {record.best}/100 in {record.rounds} {record.rounds === 1 ? "try" : "tries"}
                </p>
              )}
            </div>
          )}
        </div>

        {brief && !isCustom && <BriefNote brief={brief} />}

        {isCustom && (
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Customer name or role (optional)"
                value={customName}
                maxLength={60}
                placeholder="Maya, operations director"
                onChange={(event) => setCustomName(event.target.value)}
              />
              <Input
                label="What result matters to them (optional)"
                value={customOutcome}
                maxLength={160}
                placeholder="On-time deliveries, lower cost"
                onChange={(event) => setCustomOutcome(event.target.value)}
              />
            </div>
            <TextArea
              label="Their objection"
              rows={2}
              maxLength={300}
              value={customObjection}
              placeholder="Your setup takes too long for our team."
              onChange={(event) => setCustomObjection(event.target.value)}
            />
          </div>
        )}

        {scenario ? (
          <>
            <div className="flex items-start gap-3" aria-live="polite">
              <span
                aria-hidden="true"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600"
              >
                {scenario.customer.slice(0, 1)}
              </span>
              <div className="min-w-0 rounded-2xl rounded-tl-md border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{scenario.customer}</p>
                <p className="mt-1 text-sm leading-6 text-slate-800">{customerLine}</p>
              </div>
            </div>

            <TextArea
              label="Your reply"
              rows={5}
              maxLength={1500}
              value={reply}
              placeholder="Acknowledge the concern. Ask a question. Link your answer to a result. End with a check or next step."
              hint={`${wordCount} word${wordCount === 1 ? "" : "s"} · aim for 25 to 60`}
              onChange={(event) => setReply(event.target.value)}
            />

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={submitReply} disabled={!reply.trim()} className="btn-primary">
                {evaluation ? "Send updated reply" : "Send reply"} <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <Hint>Hint: {scenario.hint}</Hint>
          </>
        ) : (
          <Hint>Type the customer&apos;s objection above to start the practice.</Hint>
        )}

        {evaluation && scenario && (
          <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4" aria-label="Reply feedback">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className={sectionTitle}>Feedback</p>
                <p className="mt-1 text-sm leading-6 text-slate-700">
                  {evaluation.level === "strong"
                    ? "Strong reply. You listened and still moved the conversation forward."
                    : evaluation.level === "good"
                      ? "Good reply. A little more care will make it stronger."
                      : "Keep going. Use the notes below and try again."}
                </p>
              </div>
              <p className="text-2xl font-semibold tracking-tight text-slate-900">
                {evaluation.score}
                <span className="text-sm font-normal text-slate-500">/100</span>
              </p>
            </div>

            <ul className="grid gap-2.5">
              {evaluation.checks.map((check) => (
                <li key={check.id} className="flex items-start gap-2.5">
                  {check.pass ? (
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                      <Check className="h-3 w-3" />
                    </span>
                  ) : (
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-rose-100 text-rose-700">
                      <X className="h-3 w-3" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-slate-800">{check.label}</p>
                    <p className="text-[12px] leading-5 text-slate-500">{check.note}</p>
                    {check.pass && check.evidence && (
                      <p className="mt-0.5 text-[11.5px] leading-5 text-emerald-700">&ldquo;{check.evidence}&rdquo;</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div>
              <p className="text-[12px] font-semibold text-slate-700">Coaching tips</p>
              <ul className="mt-1.5 grid gap-1.5">
                {evaluation.tips.map((tip, index) => (
                  <li key={`${tip}-${index}`} className="flex gap-2 text-[12px] leading-5 text-slate-600">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={objectionFeedbackText(evaluation, scenario)} label="Copy feedback" />
              {scenario.modelReply && (
                <button type="button" onClick={() => setShowModel((value) => !value)} className="btn-secondary">
                  {showModel ? "Hide stronger reply" : "Show a stronger reply"}
                </button>
              )}
              <button type="button" onClick={nextRound} className="btn-primary">
                Next objection <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {showModel && scenario.modelReply && (
              <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-4">
                <p className="text-[11px] font-semibold tracking-wider text-brand-800 uppercase">One stronger reply</p>
                <p className="mt-1.5 text-sm leading-6 text-slate-700">{scenario.modelReply}</p>
              </div>
            )}
          </div>
        )}

        <Hint>
          Feedback uses simple writing rules, not an AI service. Each objection and your best scores stay in this
          browser.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Meeting Mirror                                                      */
/* ------------------------------------------------------------------ */

export function MeetingMirror() {
  const brief = useSavedBrief();
  const savedPlan = useSavedPlan();
  const [tab, setTab] = useState("review");
  const [ratings, setRatings] = useState<(number | null)[]>(() =>
    REVIEW_STAGES.flatMap((stage) => stage.items.map(() => null))
  );
  const [meeting, setMeeting] = useState("");
  const [note, setNote] = useState("");
  const [history, setHistory] = useState<ReviewHistoryEntry[]>([]);
  const [saved, setSaved] = useState(false);
  const [transcript, setTranscript] = useState("");

  useEffect(() => {
    try {
      setHistory(parseReviewHistory(localStorage.getItem(REVIEW_HISTORY_KEY)));
    } catch {
      // Saved reviews need browser storage. The review still works without it.
    }
  }, []);

  const totalItems = ratings.length;
  const answered = ratings.filter((value) => value !== null).length;
  const summary = useMemo(() => summarizeReview(ratings), [ratings]);
  const reviewText = useMemo(
    () => (summary ? reviewToText(summary, { meeting, note }) : ""),
    [summary, meeting, note]
  );
  const scan = useMemo(() => scanTranscript(transcript), [transcript]);
  const hasScan = scan.words >= 20;
  const planFocus = useMemo(() => (savedPlan ? planLinesByStage(savedPlan) : null), [savedPlan]);
  const lowestStage = summary ? [...summary.stages].sort((a, b) => a.score - b.score)[0] : null;
  const drillScenario = lowestStage ? practiceScenarioForStage(lowestStage.id) : null;
  const drillLabel = drillScenario ? findObjectionScenario(drillScenario).label : "";

  function rate(index: number, value: number) {
    setRatings((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
    setSaved(false);
  }

  function resetReview() {
    setRatings(REVIEW_STAGES.flatMap((stage) => stage.items.map(() => null)));
    setMeeting("");
    setNote("");
    setSaved(false);
  }

  function applyBriefToMeeting() {
    if (!brief) return;
    setMeeting(brief.customer.slice(0, 120));
    setSaved(false);
  }

  function saveReview() {
    if (!summary) return;
    const scores = Object.fromEntries(summary.stages.map((stage) => [stage.id, stage.score])) as Record<
      SalesStageId,
      number
    >;
    const entry: ReviewHistoryEntry = {
      id: `review-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      meeting: meeting.trim() || "Untitled meeting",
      overall: summary.overall,
      scores,
      focus: summary.focus.slice(0, 400),
    };
    const next = [entry, ...history].slice(0, MAX_REVIEW_HISTORY);
    setHistory(next);
    setSaved(true);
    try {
      localStorage.setItem(REVIEW_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // The review is still saved in memory for this visit.
    }
  }

  function clearHistory() {
    setHistory([]);
    try {
      localStorage.removeItem(REVIEW_HISTORY_KEY);
    } catch {
      // Nothing to clear.
    }
  }

  function downloadReview() {
    saveBlob(new Blob([reviewText], { type: "text/markdown;charset=utf-8" }), "meeting-mirror-review.md");
  }

  function downloadHistory() {
    saveBlob(new Blob([historyToCsv(history)], { type: "text/csv;charset=utf-8" }), "meeting-mirror-history.csv");
  }

  const historySection =
    history.length > 0 ? (
      <section className="grid gap-3 rounded-xl border border-slate-200 p-4" aria-label="Saved reviews">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className={sectionTitle}>Saved reviews</h3>
            <p className="mt-1 text-[11px] text-slate-500">Stored only in this browser.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={downloadHistory} className="btn-secondary !px-3 !py-1.5 text-[12px]">
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            <button type="button" onClick={clearHistory} className="btn-secondary !px-3 !py-1.5 text-[12px]">
              <Trash2 className="h-3.5 w-3.5" /> Clear history
            </button>
          </div>
        </div>
        <ul className="grid gap-2">
          {history.map((entry) => (
            <li key={entry.id} className="grid gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-slate-700">{entry.meeting}</span>
                <span className="text-slate-500">
                  {entry.date} · {entry.overall}/100
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-500" style={{ width: `${entry.overall}%` }} />
              </div>
              <p className="text-[11px] text-slate-500">
                {REVIEW_STAGES.map((stage) => `${stage.title} ${entry.scores[stage.id]}`).join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <ToolPanel>
      <div className="grid gap-4">
        <Segmented
          label="Meeting Mirror mode"
          options={[
            { value: "review", label: "Quick review" },
            { value: "scan", label: "Scan a transcript" },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === "review" ? (
          <div className="grid gap-4">
            {brief && <BriefNote brief={brief} />}
            <div>
              <h2 className={sectionTitle}>Review a real meeting</h2>
              <p className="mt-1 text-[12px] leading-5 text-slate-500">
                Think of one recent customer meeting. Rate each statement from 0 (not yet) to 4 (yes). Answer all{" "}
                {totalItems} to see your review.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              {REVIEW_SCALE.map((item) => (
                <span key={item.value} className="rounded-full border border-slate-200 bg-white px-2 py-0.5">
                  {item.value} = {item.label}
                </span>
              ))}
              <span className="ml-auto text-[11px] font-medium text-slate-600">
                {answered} of {totalItems} answered
              </span>
            </div>

            <div className="grid gap-3">
              {REVIEW_STAGES.map((stage, stageIndex) => (
                <section key={stage.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <h3 className={sectionTitle}>
                    {stageIndex + 1}. {stage.title}
                  </h3>
                  <div className="mt-2.5 grid gap-3">
                    {stage.items.map((item, itemIndex) => {
                      // Each stage has three statements.
                      const index = stageIndex * 3 + itemIndex;
                      return (
                        <div
                          key={item}
                          className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                        >
                          <p className="text-[13px] leading-5 text-slate-700">{item}</p>
                          <div role="group" aria-label={item} className="flex shrink-0 gap-1.5">
                            {REVIEW_SCALE.map((option) => {
                              const active = ratings[index] === option.value;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  title={`${option.value} = ${option.label}`}
                                  aria-label={`${option.value} ${option.label}: ${item}`}
                                  aria-pressed={active}
                                  onClick={() => rate(index, option.value)}
                                  className={`grid h-11 w-11 place-items-center rounded-full border text-[13px] font-semibold transition ${
                                    active
                                      ? "border-brand-600 bg-brand-600 text-white"
                                      : "border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700"
                                  }`}
                                >
                                  {option.value}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            {!summary && (
              <Hint>
                {answered === 0
                  ? "Rate the first statement to start."
                  : `Answer ${totalItems - answered} more statement${totalItems - answered === 1 ? "" : "s"} to see your review.`}
              </Hint>
            )}

            {summary && (
              <div className="grid gap-4">
                <div className="grid gap-3 rounded-xl border border-slate-200 p-4" aria-label="Meeting review summary">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className={sectionTitle}>Your review</h3>
                      <p className="mt-1 text-sm leading-6 text-slate-600">{summary.focus}</p>
                    </div>
                    <p className="text-3xl font-semibold tracking-tight text-slate-900">
                      {summary.overall}
                      <span className="text-sm font-normal text-slate-500">/100</span>
                    </p>
                  </div>

                  <div className="grid gap-2.5">
                    {summary.stages.map((stage) => (
                      <div key={stage.id} className="grid gap-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-medium text-slate-700">{stage.title}</span>
                          <span className="text-slate-500">{stage.score}/100</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-brand-600" style={{ width: `${stage.score}%` }} />
                        </div>
                        {planFocus?.[stage.id] && (
                          <p className="text-[11px] leading-5 text-slate-500">You planned: {planFocus[stage.id]}</p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-1">
                    <p className="text-[12px] font-semibold text-slate-700">What worked</p>
                    {summary.strengths.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {summary.strengths.map((stage) => (
                          <span
                            key={stage.id}
                            className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset"
                          >
                            {stage.title} · {stage.score}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[12px] text-slate-500">
                        No stage scored 70 or more yet. Start with the actions below.
                      </p>
                    )}
                  </div>

                  <div className="grid gap-1.5">
                    <p className="text-[12px] font-semibold text-slate-700">Action plan</p>
                    <ol className="list-decimal space-y-1.5 pl-4 text-[12.5px] leading-5 text-slate-700">
                      {summary.actions.map((action, index) => (
                        <li key={`${action}-${index}`}>{action}</li>
                      ))}
                    </ol>
                  </div>

                  {lowestStage && drillScenario && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                      <p className="text-[12px] leading-5 text-slate-600">
                        Lowest stage: <span className="font-medium text-slate-800">{lowestStage.title}</span> (
                        {lowestStage.score}/100). Practise with a {drillLabel} objection.
                      </p>
                      <Link
                        href={`/tools/objection-rehearsal?scenario=${drillScenario}`}
                        className="btn-secondary !px-3 !py-1.5 text-[12px]"
                      >
                        Practise {lowestStage.title} <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}

                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <Input
                        label="Meeting with (optional)"
                        value={meeting}
                        maxLength={120}
                        placeholder="Customer name or project"
                        onChange={(event) => setMeeting(event.target.value)}
                      />
                    </div>
                    {brief && (
                      <button type="button" onClick={applyBriefToMeeting} className="btn-secondary">
                        Use customer brief
                      </button>
                    )}
                  </div>
                  <TextArea
                    label="One thing I will do differently"
                    rows={2}
                    maxLength={500}
                    value={note}
                    placeholder="Ask one more question before I answer an objection."
                    onChange={(event) => setNote(event.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <CopyButton value={reviewText} label="Copy review" />
                  <button type="button" onClick={downloadReview} className="btn-primary">
                    <Download className="h-4 w-4" /> Download .md
                  </button>
                  <button type="button" onClick={saveReview} disabled={saved} className="btn-secondary">
                    <Save className="h-4 w-4" /> {saved ? "Saved to history" : "Save to history"}
                  </button>
                  <button type="button" onClick={resetReview} className="btn-secondary">
                    <RotateCcw className="h-4 w-4" /> Start a new review
                  </button>
                </div>
              </div>
            )}

            {historySection}
            <Hint>
              Use this after a call while the details are fresh. Pick one practice for the next meeting.
            </Hint>
          </div>
        ) : (
          <div className="grid gap-4">
            <div>
              <h2 className={sectionTitle}>Scan a transcript</h2>
              <p className="mt-1 text-[12px] leading-5 text-slate-500">
                Paste what was said in a customer call, or in a practice role-play. Add labels such as Seller: and
                Customer: to see who talked more. The scan counts questions, focus words, empathy lines, next-step
                lines and the word &quot;but&quot;.
              </p>
            </div>

            <TextArea
              label="Conversation transcript"
              rows={8}
              maxLength={20000}
              value={transcript}
              placeholder="Paste what was said. Labels such as Seller: and Customer: are fine."
              onChange={(event) => setTranscript(event.target.value)}
              hint="Nothing is uploaded. The scan runs in your browser with simple word and phrase counts."
            />

            {transcript.trim().length > 0 && !hasScan && <Hint>Add at least 20 words to get a useful scan.</Hint>}

            {hasScan && (
              <div className="grid gap-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Stat label="Balance score" value={`${scan.score}/100`} />
                  <Stat label="Words" value={scan.words} />
                  <Stat label={scan.talkShare !== null ? "Your questions" : "Questions"} value={scan.questions} />
                  {scan.talkShare !== null && <Stat label="Your talk share" value={`${scan.talkShare}%`} />}
                  <Stat label="You-focus" value={`${scan.youShare}%`} />
                  <Stat label="Empathy lines" value={scan.empathyTotal} />
                  <Stat label="Next-step lines" value={scan.nextStepTotal} />
                  <Stat label='"But" count' value={scan.butCount} />
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <h3 className={sectionTitle}>What to try next</h3>
                  <ul className="mt-2 grid gap-1.5">
                    {scan.tips.map((tip, index) => (
                      <li key={`${tip}-${index}`} className="flex gap-2 text-[12.5px] leading-5 text-slate-700">
                        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Hint>The scan is a rough guide from word counts, not a full review.</Hint>
              </div>
            )}
          </div>
        )}
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Customer Clarity Map                                                */
/* ------------------------------------------------------------------ */

export function CustomerClarityMap() {
  const [map, setMap] = useState<ClarityMap>(() => ({ ...DEFAULT_CLARITY }));

  const clean = useMemo(() => sanitizeClarityMap(map), [map]);
  const markdown = useMemo(() => buildClarityMarkdown(map), [map]);
  const progress = useMemo(() => clarityCompleteness(map), [map]);

  /* Save the five key lines so the other Sales tools can read them. */
  useEffect(() => {
    try {
      localStorage.setItem(SALES_BRIEF_KEY, JSON.stringify(briefFromClarity(map)));
    } catch {
      // Saving the brief is optional.
    }
  }, [map]);

  function update(key: keyof ClarityMap, value: string) {
    setMap((prev) => ({ ...prev, [key]: value }));
  }

  function loadSample() {
    setMap({ ...DEFAULT_CLARITY });
  }

  function clearMap() {
    setMap(sanitizeClarityMap(null));
  }

  function downloadMap() {
    saveBlob(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), clarityFileName(map));
  }

  return (
    <ToolPanel>
      <SplitLayout
        left={
          <div className="grid gap-4">
            {CLARITY_SECTIONS.map((section) => (
              <section key={section.id} className="grid gap-3 rounded-xl border border-slate-200 p-4">
                <div>
                  <h2 className={sectionTitle}>{section.title}</h2>
                  <p className="mt-1 text-[12px] leading-5 text-slate-500">{section.blurb}</p>
                </div>
                {CLARITY_FIELDS.filter((field) => field.section === section.id).map((field) =>
                  field.multiline ? (
                    <TextArea
                      key={field.key}
                      label={field.label}
                      rows={field.rows ?? 3}
                      maxLength={field.max}
                      value={map[field.key]}
                      placeholder={field.placeholder}
                      onChange={(event) => update(field.key, event.target.value)}
                    />
                  ) : (
                    <Input
                      key={field.key}
                      label={field.label}
                      maxLength={field.max}
                      value={map[field.key]}
                      placeholder={field.placeholder}
                      onChange={(event) => update(field.key, event.target.value)}
                    />
                  )
                )}
                {section.id === "research" && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[12px] font-semibold text-slate-700">
                      Three questions to ask about their research
                    </p>
                    <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[12px] leading-5 text-slate-600">
                      {RESEARCH_QUESTIONS.map((question) => (
                        <li key={question}>{question}</li>
                      ))}
                    </ol>
                    <p className="mt-2 text-[11px] leading-5 text-slate-500">
                      If they have done a lot of research, help them narrow the choices instead of adding more.
                    </p>
                  </div>
                )}
              </section>
            ))}

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={downloadMap} className="btn-primary">
                <Download className="h-4 w-4" /> Download .md
              </button>
              <CopyButton value={markdown} label="Copy Markdown" />
              <button
                type="button"
                onClick={() => printDocument(buildClarityPrintHtml(map))}
                className="btn-secondary"
              >
                <Printer className="h-4 w-4" /> Print brief
              </button>
              <button type="button" onClick={loadSample} className="btn-secondary">
                Load sample
              </button>
              <button type="button" onClick={clearMap} className="btn-secondary">
                Clear map
              </button>
            </div>
            <Hint>Nothing is uploaded. Your brief is saved in this browser for the other Sales tools.</Hint>
          </div>
        }
        right={
          <div className="lg:sticky lg:top-6">
            <p className="label">Preview</p>
            <div className="rounded-xl border border-slate-200 bg-white p-5" aria-label="Customer clarity map preview">
              <p className={sectionTitle}>Customer clarity map</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
                {clean.customer || "New customer"}
              </h2>

              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
                  <span>Brief completeness</span>
                  <span>{progress.percent}%</span>
                </div>
                <div
                  className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-label="Brief completeness"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress.percent}
                >
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${progress.percent}%` }} />
                </div>
                <p className="mt-1.5 text-[11px] leading-5 text-slate-500">
                  {progress.missing.length === 0
                    ? "Essential fields are covered."
                    : `Still needed: ${progress.missing.join(", ")}.`}
                </p>
              </div>

              <div className="mt-4 grid gap-4">
                {CLARITY_SECTIONS.map((section) => {
                  const filled = CLARITY_FIELDS.filter(
                    (field) => field.section === section.id && clean[field.key].length > 0
                  );
                  return (
                    <section key={section.id}>
                      <h3 className="border-b border-slate-200 pb-1 text-sm font-semibold text-slate-800">
                        {section.title}
                      </h3>
                      <div className="mt-2 grid gap-2">
                        {filled.length === 0 && <p className="text-[12px] text-slate-400">Nothing added yet.</p>}
                        {filled.map((field) => (
                          <div key={field.key}>
                            <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                              {field.label}
                            </p>
                            <p className="mt-0.5 text-[12.5px] leading-5 whitespace-pre-line text-slate-700">
                              {clean[field.key]}
                            </p>
                          </div>
                        ))}
                        {section.id === "research" && (
                          <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-[11px] font-semibold text-slate-600">
                              Questions to ask about their research
                            </p>
                            <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-[12px] leading-5 text-slate-600">
                              {RESEARCH_QUESTIONS.map((question) => (
                                <li key={question}>{question}</li>
                              ))}
                            </ol>
                          </div>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          </div>
        }
      />
    </ToolPanel>
  );
}
