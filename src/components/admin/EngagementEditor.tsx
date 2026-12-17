"use client";

import { Plus, Trash2, X } from "lucide-react";
import { Input, Select } from "@/components/tools/ui";
import {
  ENGAGEMENT_KINDS,
  ENGAGEMENT_LABELS,
  newEngagementId,
  type EngagementKind,
  type EngagementQuestion,
  type PostEngagement,
  type QuestionType,
} from "@/lib/engagement";

const MAX_ENGAGEMENTS = 6;
const MAX_QUESTIONS = 8;

const KIND_NOTES: Record<EngagementKind, string> = {
  poll: "One question with 2 to 6 choices. Readers see the results after they vote.",
  rating: "One 1 to 5 score. Readers see the average after they vote.",
  survey: "Up to 8 questions: one answer, several answers, a 1 to 5 scale or a short text.",
  quiz: "Up to 8 questions with one right answer. Readers see their score at once.",
};

const SURVEY_TYPES = [
  { value: "single", label: "One answer" },
  { value: "multiple", label: "Several answers" },
  { value: "scale", label: "Scale 1 to 5" },
  { value: "text", label: "Short text" },
];

type UpdateQuestion = (
  engagement: PostEngagement,
  questionId: string,
  patch: Partial<EngagementQuestion>
) => void;

function freshQuestion(type: QuestionType, prompt: string, quiz = false): EngagementQuestion {
  return {
    id: newEngagementId("q"),
    prompt,
    type,
    options:
      type === "single" || type === "multiple" ? ["First choice", "Second choice"] : [],
    ...(quiz ? { correct: 0 } : {}),
  };
}

function newEngagement(kind: EngagementKind): PostEngagement {
  const id = newEngagementId(kind);
  if (kind === "poll") {
    return {
      id,
      kind,
      title: "Quick poll",
      intro: "Pick the option that fits you best.",
      questions: [
        {
          id: newEngagementId("q"),
          prompt: "Which option do you agree with most?",
          type: "single",
          options: ["First choice", "Second choice"],
        },
      ],
    };
  }
  if (kind === "rating") {
    return {
      id,
      kind,
      title: "How useful was this post?",
      intro: "",
      questions: [
        {
          id: newEngagementId("q"),
          prompt: "Rate this post from 1 to 5",
          type: "scale",
          options: [],
          minLabel: "Not useful",
          maxLabel: "Very useful",
        },
      ],
    };
  }
  if (kind === "survey") {
    return {
      id,
      kind,
      title: "Tell us what you think",
      intro: "Two quick questions to help us make better posts.",
      questions: [
        {
          id: newEngagementId("q"),
          prompt: "Did this post help you?",
          type: "single",
          options: ["Yes", "No", "Not sure"],
        },
        {
          id: newEngagementId("q"),
          prompt: "What should we cover next?",
          type: "text",
          options: [],
        },
      ],
    };
  }
  return {
    id,
    kind,
    title: "Quick quiz",
    intro: "Answer the questions and check your score.",
    questions: [freshQuestion("single", "Question 1", true)],
  };
}

function OptionList({
  engagement,
  question,
  allowCorrect = false,
  onUpdate,
}: {
  engagement: PostEngagement;
  question: EngagementQuestion;
  allowCorrect?: boolean;
  onUpdate: UpdateQuestion;
}) {
  const maxOptions = engagement.kind === "quiz" ? 4 : 6;

  function setOptions(options: string[], correct?: number) {
    const patch: Partial<EngagementQuestion> = { options };
    if (allowCorrect) patch.correct = correct ?? 0;
    onUpdate(engagement, question.id, patch);
  }

  function changeOption(index: number, value: string) {
    setOptions(
      question.options.map((option, i) => (i === index ? value : option)),
      question.correct
    );
  }

  function removeOption(index: number) {
    if (question.options.length <= 2) return;
    const next = question.options.filter((_, i) => i !== index);
    let correct = question.correct ?? 0;
    if (correct > index) correct -= 1;
    if (correct >= next.length) correct = next.length - 1;
    setOptions(next, correct);
  }

  function addOption() {
    if (question.options.length >= maxOptions) return;
    setOptions([...question.options, `Choice ${question.options.length + 1}`], question.correct);
  }

  return (
    <div className="mt-2 space-y-1.5">
      {question.options.map((option, index) => (
        <div key={index} className="flex items-center gap-2">
          {allowCorrect && (
            <input
              type="radio"
              name={`correct-${engagement.id}-${question.id}`}
              checked={(question.correct ?? 0) === index}
              onChange={() => onUpdate(engagement, question.id, { correct: index })}
              aria-label={`Mark choice ${index + 1} as the right answer`}
              title="Right answer"
              className="h-4 w-4 shrink-0 accent-brand-600"
            />
          )}
          <input
            value={option}
            onChange={(event) => changeOption(index, event.target.value)}
            aria-label={`Choice ${index + 1}`}
            maxLength={80}
            className="field !py-2 text-[12.5px]"
          />
          <button
            type="button"
            onClick={() => removeOption(index)}
            disabled={question.options.length <= 2}
            aria-label={`Remove choice ${index + 1}`}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600 disabled:opacity-30"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={addOption}
        disabled={question.options.length >= maxOptions}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:text-brand-800 disabled:opacity-40"
      >
        <Plus className="h-3 w-3" aria-hidden="true" /> Add choice
      </button>
    </div>
  );
}

/** Admin editor for the polls, ratings, surveys and quizzes on a post. */
export default function EngagementEditor({
  engagements,
  onChange,
}: {
  engagements: PostEngagement[];
  onChange: (next: PostEngagement[]) => void;
}) {
  function add(kind: EngagementKind) {
    if (engagements.length >= MAX_ENGAGEMENTS) return;
    onChange([...engagements, newEngagement(kind)]);
  }

  function update(id: string, patch: Partial<PostEngagement>) {
    onChange(engagements.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function remove(id: string) {
    onChange(engagements.filter((item) => item.id !== id));
  }

  function updateQuestion(
    engagement: PostEngagement,
    questionId: string,
    patch: Partial<EngagementQuestion>
  ) {
    update(engagement.id, {
      questions: engagement.questions.map((question) =>
        question.id === questionId ? { ...question, ...patch } : question
      ),
    });
  }

  function removeQuestion(engagement: PostEngagement, questionId: string) {
    if (engagement.questions.length <= 1) return;
    update(engagement.id, {
      questions: engagement.questions.filter((question) => question.id !== questionId),
    });
  }

  function addQuestion(engagement: PostEngagement) {
    if (engagement.questions.length >= MAX_QUESTIONS) return;
    update(engagement.id, {
      questions: [
        ...engagement.questions,
        freshQuestion("single", `Question ${engagement.questions.length + 1}`, engagement.kind === "quiz"),
      ],
    });
  }

  function changeSurveyType(engagement: PostEngagement, question: EngagementQuestion, type: QuestionType) {
    if (type === question.type) return;
    const needsChoices = type === "single" || type === "multiple";
    updateQuestion(engagement, question.id, {
      type,
      options: needsChoices
        ? question.options.length >= 2
          ? question.options
          : ["First choice", "Second choice"]
        : [],
      correct: undefined,
      minLabel: type === "scale" ? question.minLabel || "Low" : undefined,
      maxLabel: type === "scale" ? question.maxLabel || "High" : undefined,
    });
  }

  return (
    <div className="card p-4 sm:p-5">
      <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
        Polls, surveys and quizzes
      </p>
      <p className="mt-1 text-[11px] leading-5 text-slate-400">
        Add things readers can answer at the end of the post. Each reader answers once. Results
        show after they answer.
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {ENGAGEMENT_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => add(kind)}
            disabled={engagements.length >= MAX_ENGAGEMENTS}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3 w-3" aria-hidden="true" /> {ENGAGEMENT_LABELS[kind]}
          </button>
        ))}
      </div>
      {engagements.length >= MAX_ENGAGEMENTS && (
        <p className="mt-2 text-[11px] text-slate-400">
          You can add up to {MAX_ENGAGEMENTS} items to a post.
        </p>
      )}

      {engagements.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-3.5 py-4 text-center text-[12px] text-slate-400">
          No polls or surveys yet. Pick a type above to add one.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {engagements.map((engagement) => {
            const first = engagement.questions[0];
            return (
              <div key={engagement.id} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-100 ring-inset">
                      {ENGAGEMENT_LABELS[engagement.kind]}
                    </span>
                    <p className="mt-1.5 text-[11px] leading-5 text-slate-500">
                      {KIND_NOTES[engagement.kind]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(engagement.id)}
                    aria-label={`Remove this ${ENGAGEMENT_LABELS[engagement.kind].toLowerCase()}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Title"
                    value={engagement.title}
                    maxLength={120}
                    onChange={(event) => update(engagement.id, { title: event.target.value })}
                    placeholder="Quick poll"
                  />
                  <Input
                    label="Short intro (optional)"
                    value={engagement.intro}
                    maxLength={300}
                    onChange={(event) => update(engagement.id, { intro: event.target.value })}
                    placeholder="One line above the questions."
                  />
                </div>

                {engagement.kind === "poll" && first && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                    <Input
                      label="Question"
                      value={first.prompt}
                      maxLength={200}
                      onChange={(event) =>
                        updateQuestion(engagement, first.id, { prompt: event.target.value })
                      }
                    />
                    <OptionList
                      engagement={engagement}
                      question={first}
                      onUpdate={updateQuestion}
                    />
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      2 to 6 choices. Readers pick one.
                    </p>
                  </div>
                )}

                {engagement.kind === "rating" && first && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                    <Input
                      label="Question"
                      value={first.prompt}
                      maxLength={200}
                      onChange={(event) =>
                        updateQuestion(engagement, first.id, { prompt: event.target.value })
                      }
                    />
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <Input
                        label="Label for 1"
                        value={first.minLabel ?? ""}
                        maxLength={40}
                        onChange={(event) =>
                          updateQuestion(engagement, first.id, { minLabel: event.target.value })
                        }
                        placeholder="Not useful"
                      />
                      <Input
                        label="Label for 5"
                        value={first.maxLabel ?? ""}
                        maxLength={40}
                        onChange={(event) =>
                          updateQuestion(engagement, first.id, { maxLabel: event.target.value })
                        }
                        placeholder="Very useful"
                      />
                    </div>
                  </div>
                )}

                {engagement.kind === "quiz" && (
                  <div className="mt-3 space-y-2">
                    {engagement.questions.map((question, index) => (
                      <div key={question.id} className="rounded-xl border border-slate-200 bg-white p-3">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <Input
                              label={`Question ${index + 1}`}
                              value={question.prompt}
                              maxLength={200}
                              onChange={(event) =>
                                updateQuestion(engagement, question.id, {
                                  prompt: event.target.value,
                                })
                              }
                            />
                            <OptionList
                              engagement={engagement}
                              question={question}
                              allowCorrect
                              onUpdate={updateQuestion}
                            />
                            <p className="mt-1.5 text-[11px] text-slate-400">
                              2 to 4 choices. Fill the circle next to the right answer.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeQuestion(engagement, question.id)}
                            disabled={engagement.questions.length <= 1}
                            aria-label={`Remove question ${index + 1}`}
                            className="mt-6 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-rose-600 disabled:opacity-30"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {engagement.questions.length < MAX_QUESTIONS && (
                      <button
                        type="button"
                        onClick={() => addQuestion(engagement)}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" /> Add question
                      </button>
                    )}
                  </div>
                )}

                {engagement.kind === "survey" && (
                  <div className="mt-3 space-y-2">
                    {engagement.questions.map((question, index) => (
                      <div key={question.id} className="rounded-xl border border-slate-200 bg-white p-3">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1 space-y-2">
                            <Input
                              label={`Question ${index + 1}`}
                              value={question.prompt}
                              maxLength={200}
                              onChange={(event) =>
                                updateQuestion(engagement, question.id, {
                                  prompt: event.target.value,
                                })
                              }
                            />
                            <Select
                              label="Answer type"
                              value={question.type}
                              onChange={(event) =>
                                changeSurveyType(
                                  engagement,
                                  question,
                                  event.target.value as QuestionType
                                )
                              }
                              options={SURVEY_TYPES}
                            />
                            {(question.type === "single" || question.type === "multiple") && (
                              <OptionList
                                engagement={engagement}
                                question={question}
                                onUpdate={updateQuestion}
                              />
                            )}
                            {question.type === "scale" && (
                              <div className="grid gap-2 sm:grid-cols-2">
                                <Input
                                  label="Label for 1"
                                  value={question.minLabel ?? ""}
                                  maxLength={40}
                                  onChange={(event) =>
                                    updateQuestion(engagement, question.id, {
                                      minLabel: event.target.value,
                                    })
                                  }
                                  placeholder="Low"
                                />
                                <Input
                                  label="Label for 5"
                                  value={question.maxLabel ?? ""}
                                  maxLength={40}
                                  onChange={(event) =>
                                    updateQuestion(engagement, question.id, {
                                      maxLabel: event.target.value,
                                    })
                                  }
                                  placeholder="High"
                                />
                              </div>
                            )}
                            {question.type === "text" && (
                              <p className="text-[11px] text-slate-400">
                                Readers write a short answer (up to 500 characters).
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeQuestion(engagement, question.id)}
                            disabled={engagement.questions.length <= 1}
                            aria-label={`Remove question ${index + 1}`}
                            className="mt-6 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-rose-600 disabled:opacity-30"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {engagement.questions.length < MAX_QUESTIONS && (
                      <button
                        type="button"
                        onClick={() => addQuestion(engagement)}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" /> Add question
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
