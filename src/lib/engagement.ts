/**
 * Pure helpers for post engagement: polls, ratings, surveys and quizzes.
 * This file has no database or React imports, so tests can load it.
 */

export const ENGAGEMENT_KINDS = ["poll", "rating", "survey", "quiz"] as const;
export type EngagementKind = (typeof ENGAGEMENT_KINDS)[number];

export const ENGAGEMENT_LABELS: Record<EngagementKind, string> = {
  poll: "Poll",
  rating: "Rating",
  survey: "Survey",
  quiz: "Quiz",
};

export const QUESTION_TYPES = ["single", "multiple", "scale", "text"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export type EngagementQuestion = {
  id: string;
  prompt: string;
  type: QuestionType;
  /** Choices for single and multiple questions. */
  options: string[];
  /** Quiz only: index of the right option. */
  correct?: number;
  /** Scale only: names for 1 and 5. */
  minLabel?: string;
  maxLabel?: string;
};

export type PostEngagement = {
  id: string;
  kind: EngagementKind;
  title: string;
  intro: string;
  questions: EngagementQuestion[];
};

export type PublicQuestion = Omit<EngagementQuestion, "correct">;
export type PublicEngagement = Omit<PostEngagement, "questions"> & {
  questions: PublicQuestion[];
};

export type EngagementAnswerValue = number | number[] | string;
export type EngagementAnswer = { questionId: string; value: EngagementAnswerValue };
export type StoredResponse = { answers: EngagementAnswer[] };

export type QuestionResult = {
  questionId: string;
  /** Single and multiple: one count per option. Scale: counts for 1 to 5. */
  counts?: number[];
  /** Responses that gave an answer to this question. */
  answered: number;
  /** Scale only: mean value, one decimal place. */
  average?: number;
  /** Text only: number of written answers. */
  textCount?: number;
};

export type EngagementResults = {
  total: number;
  /** Quiz only: mean score, one decimal place. */
  averageScore?: number;
  questions: QuestionResult[];
};

export type QuizGrade = {
  score: number;
  total: number;
  correct: Record<string, number>;
};

const MAX_ENGAGEMENTS = 6;
const MAX_QUESTIONS = 8;

const KIND_TITLES: Record<EngagementKind, string> = {
  poll: "Quick poll",
  rating: "How useful was this post?",
  survey: "Tell us what you think",
  quiz: "Quick quiz",
};

export function newEngagementId(prefix = "e"): string {
  const random = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36).slice(-4);
  return `${prefix}_${random}${time}`;
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanId(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  return /^[a-zA-Z0-9_-]{2,48}$/.test(text) ? text : "";
}

function cleanOptions(value: unknown, min: number, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const list = value
    .map((item) => cleanText(item, 80))
    .filter(Boolean)
    .slice(0, max);
  return list.length >= min ? list : [];
}

function cleanQuestion(
  raw: unknown,
  kind: EngagementKind,
  index: number
): EngagementQuestion | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const fallbackPrompt = `Question ${index + 1}`;
  const id = cleanId(item.id) || newEngagementId("q");
  const prompt = cleanText(item.prompt, 200).slice(0, 200);

  if (kind === "poll" || kind === "quiz") {
    const options = cleanOptions(item.options, 2, kind === "quiz" ? 4 : 6);
    if (options.length === 0) return null;
    if (kind === "quiz") {
      const rawCorrect = typeof item.correct === "number" ? Math.trunc(item.correct) : 0;
      const correct = rawCorrect >= 0 && rawCorrect < options.length ? rawCorrect : 0;
      return { id, prompt: prompt || fallbackPrompt, type: "single", options, correct };
    }
    return { id, prompt: prompt || fallbackPrompt, type: "single", options };
  }

  if (kind === "rating") {
    return {
      id,
      prompt: prompt || KIND_TITLES.rating,
      type: "scale",
      options: [],
      minLabel: cleanText(item.minLabel, 40) || "Not useful",
      maxLabel: cleanText(item.maxLabel, 40) || "Very useful",
    };
  }

  // Survey questions can use any of the four types.
  const type: QuestionType = QUESTION_TYPES.includes(item.type as QuestionType)
    ? (item.type as QuestionType)
    : "single";
  if (type === "text") {
    return { id, prompt: prompt || fallbackPrompt, type, options: [] };
  }
  if (type === "scale") {
    return {
      id,
      prompt: prompt || fallbackPrompt,
      type,
      options: [],
      minLabel: cleanText(item.minLabel, 40),
      maxLabel: cleanText(item.maxLabel, 40),
    };
  }
  const options = cleanOptions(item.options, 2, 6);
  if (options.length === 0) return null;
  return { id, prompt: prompt || fallbackPrompt, type, options };
}

/** Turns stored or posted data into safe engagement items for a post. */
export function sanitizeEngagements(raw: unknown): PostEngagement[] {
  if (!Array.isArray(raw)) return [];
  const used = new Set<string>();
  const result: PostEngagement[] = [];

  for (const entry of raw.slice(0, MAX_ENGAGEMENTS)) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const kind = ENGAGEMENT_KINDS.includes(item.kind as EngagementKind)
      ? (item.kind as EngagementKind)
      : null;
    if (!kind) continue;

    let id = cleanId(item.id) || newEngagementId(kind);
    if (used.has(id)) id = newEngagementId(kind);
    while (used.has(id)) id = newEngagementId(kind);
    used.add(id);

    const rawQuestions = Array.isArray(item.questions) ? item.questions : [];
    const limit = kind === "poll" || kind === "rating" ? 1 : MAX_QUESTIONS;
    const questions: EngagementQuestion[] = [];
    for (const rawQuestion of rawQuestions.slice(0, limit)) {
      const question = cleanQuestion(rawQuestion, kind, questions.length);
      if (question) questions.push(question);
    }
    if (questions.length === 0) continue;

    result.push({
      id,
      kind,
      title: cleanText(item.title, 120) || KIND_TITLES[kind],
      intro: cleanText(item.intro, 300),
      questions,
    });
  }

  return result;
}

/** The shape sent to the browser. Quiz answers are removed so readers cannot peek. */
export function stripQuizAnswers(engagements: PostEngagement[]): PublicEngagement[] {
  return engagements.map((engagement) => ({
    id: engagement.id,
    kind: engagement.kind,
    title: engagement.title,
    intro: engagement.intro,
    questions: engagement.questions.map(({ correct: _correct, ...question }) => question),
  }));
}

export function questionAnswered(question: PublicQuestion, value: unknown): boolean {
  if (question.type === "single" || question.type === "scale") {
    return typeof value === "number";
  }
  if (question.type === "multiple") {
    return Array.isArray(value) && value.length > 0;
  }
  return typeof value === "string" && value.trim().length > 0;
}

const INVALID_ANSWER = "Answer every question before you send.";

/** Checks a posted set of answers and returns clean values in question order. */
export function validateAnswers(
  engagement: PostEngagement,
  raw: unknown
): { ok: true; answers: EngagementAnswer[] } | { ok: false; error: string } {
  const list = Array.isArray(raw) ? raw : [];
  const byId = new Map<string, unknown>();
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as { questionId?: unknown; value?: unknown };
    if (typeof row.questionId === "string") byId.set(row.questionId, row.value);
  }

  const answers: EngagementAnswer[] = [];
  for (const question of engagement.questions) {
    const value = byId.get(question.id);

    if (question.type === "single") {
      if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < 0 ||
        value >= question.options.length
      ) {
        return { ok: false, error: INVALID_ANSWER };
      }
      answers.push({ questionId: question.id, value });
      continue;
    }

    if (question.type === "multiple") {
      if (!Array.isArray(value) || value.length === 0) {
        return { ok: false, error: INVALID_ANSWER };
      }
      const picked: number[] = [];
      for (const item of value) {
        if (
          typeof item !== "number" ||
          !Number.isInteger(item) ||
          item < 0 ||
          item >= question.options.length ||
          picked.includes(item)
        ) {
          return { ok: false, error: INVALID_ANSWER };
        }
        picked.push(item);
      }
      answers.push({ questionId: question.id, value: picked.sort((a, b) => a - b) });
      continue;
    }

    if (question.type === "scale") {
      if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) {
        return { ok: false, error: INVALID_ANSWER };
      }
      answers.push({ questionId: question.id, value });
      continue;
    }

    const text = typeof value === "string" ? value.trim() : "";
    if (!text) return { ok: false, error: INVALID_ANSWER };
    if (text.length > 500) {
      return { ok: false, error: "Keep each written answer under 500 characters." };
    }
    answers.push({ questionId: question.id, value: text });
  }

  return { ok: true, answers };
}

/** Grades a quiz, or returns null for other kinds. */
export function gradeQuiz(
  engagement: PostEngagement,
  answers: EngagementAnswer[]
): QuizGrade | null {
  if (engagement.kind !== "quiz") return null;
  const byId = new Map(answers.map((answer) => [answer.questionId, answer.value]));
  const correct: Record<string, number> = {};
  let score = 0;

  for (const question of engagement.questions) {
    const right =
      typeof question.correct === "number" &&
      question.correct >= 0 &&
      question.correct < question.options.length
        ? question.correct
        : 0;
    correct[question.id] = right;
    if (byId.get(question.id) === right) score += 1;
  }

  return { score, total: engagement.questions.length, correct };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Adds up a list of answers into totals that the results view can show. */
export function summarizeResponses(
  engagement: PostEngagement,
  responses: StoredResponse[]
): EngagementResults {
  const total = responses.length;

  const questions: QuestionResult[] = engagement.questions.map((question) => {
    if (question.type === "text") {
      let textCount = 0;
      for (const response of responses) {
        const answer = response.answers?.find((item) => item.questionId === question.id);
        if (answer && typeof answer.value === "string" && answer.value.trim()) textCount += 1;
      }
      return { questionId: question.id, answered: textCount, textCount };
    }

    if (question.type === "scale") {
      const counts = [0, 0, 0, 0, 0];
      let answered = 0;
      let sum = 0;
      for (const response of responses) {
        const answer = response.answers?.find((item) => item.questionId === question.id);
        if (
          answer &&
          typeof answer.value === "number" &&
          Number.isInteger(answer.value) &&
          answer.value >= 1 &&
          answer.value <= 5
        ) {
          counts[answer.value - 1] += 1;
          answered += 1;
          sum += answer.value;
        }
      }
      return answered === 0
        ? { questionId: question.id, counts, answered }
        : { questionId: question.id, counts, answered, average: round1(sum / answered) };
    }

    const counts = question.options.map(() => 0);
    let answered = 0;
    for (const response of responses) {
      const answer = response.answers?.find((item) => item.questionId === question.id);
      if (!answer) continue;
      if (
        question.type === "single" &&
        typeof answer.value === "number" &&
        Number.isInteger(answer.value) &&
        answer.value >= 0 &&
        answer.value < counts.length
      ) {
        counts[answer.value] += 1;
        answered += 1;
      } else if (question.type === "multiple" && Array.isArray(answer.value)) {
        const seen = new Set<number>();
        for (const item of answer.value) {
          if (
            typeof item === "number" &&
            Number.isInteger(item) &&
            item >= 0 &&
            item < counts.length
          ) {
            seen.add(item);
          }
        }
        if (seen.size > 0) {
          answered += 1;
          for (const index of seen) counts[index] += 1;
        }
      }
    }
    return { questionId: question.id, counts, answered };
  });

  const results: EngagementResults = { total, questions };
  if (engagement.kind === "quiz" && total > 0) {
    let sum = 0;
    for (const response of responses) {
      const grade = gradeQuiz(engagement, response.answers ?? []);
      sum += grade?.score ?? 0;
    }
    results.averageScore = round1(sum / total);
  }
  return results;
}
