/**
 * The questions, scoring and result text behind the Bad Eating Habits Quiz.
 * Every function is pure, so the quiz can be checked without the browser.
 */

import { HABIT_GROUPS, groupLabel, habitById, type Habit, type HabitGroupId } from "./habits";

export type QuizItem = { habitId: string; statement: string };

/** 15 statements, spread across the habit groups. */
export const QUIZ_ITEMS: QuizItem[] = [
  { habitId: "sugary-drinks", statement: "I drink sweet drinks most days." },
  { habitId: "skipping-breakfast", statement: "I skip breakfast." },
  { habitId: "eating-too-fast", statement: "I eat my meals very fast." },
  { habitId: "big-portions", statement: "I serve very large portions." },
  { habitId: "no-vegetables", statement: "I eat meals without vegetables." },
  { habitId: "fast-food", statement: "I eat fast food most days." },
  { habitId: "constant-snacking", statement: "I snack many times through the day." },
  { habitId: "sweets-after-every-meal", statement: "I eat sweets after every meal." },
  { habitId: "eating-from-the-packet", statement: "I eat snacks straight from the packet." },
  { habitId: "late-night-snacking", statement: "I eat late at night before bed." },
  { habitId: "eating-when-bored", statement: "I eat when I am bored." },
  { habitId: "eating-when-stressed", statement: "I eat when I feel stressed." },
  { habitId: "eating-in-front-of-the-tv", statement: "I eat in front of the TV." },
  { habitId: "eating-at-the-desk", statement: "I eat at my desk or computer." },
  { habitId: "skipping-post-workout", statement: "I do not eat after training." },
];

/** The four answers for each statement: Never, Sometimes, Often, Every day. */
export const QUIZ_CHOICES: { value: number; label: string }[] = [
  { value: 0, label: "Never" },
  { value: 1, label: "Sometimes" },
  { value: 2, label: "Often" },
  { value: 3, label: "Every day" },
];

export const MAX_SCORE = QUIZ_ITEMS.length * 3;

export function defaultAnswers(): number[] {
  return QUIZ_ITEMS.map(() => 1);
}

function clampChoice(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(3, Math.max(0, Math.round(value)));
}

export function choiceLabel(value: number): string {
  return QUIZ_CHOICES[clampChoice(value)].label;
}

export function scoreQuiz(answers: number[]): number {
  return QUIZ_ITEMS.reduce((sum, _item, index) => sum + clampChoice(answers[index]), 0);
}

export type QuizBand = { title: string; summary: string };

export function bandFor(score: number): QuizBand {
  if (score <= 8) {
    return {
      title: "Few bad habits",
      summary: "Your eating habits look mostly steady. Keep going and watch the few habits that scored Often.",
    };
  }
  if (score <= 18) {
    return {
      title: "Some habits to watch",
      summary: "A few habits show up often. Pick one or two of them and change them first.",
    };
  }
  if (score <= 30) {
    return {
      title: "Many habits to change",
      summary: "Several habits are part of your week. Start with one small fix and keep it going.",
    };
  }
  return {
    title: "A lot to work on",
    summary: "Many habits show up most days. Choose the first step below and take it one day at a time.",
  };
}

export type QuizGroupScore = {
  group: HabitGroupId;
  label: string;
  /** Average answer for the group, from 0 to 3. */
  average: number;
  /** How many quiz statements belong to the group. */
  count: number;
};

/** Average score for each group in the quiz, highest first. */
export function groupScores(answers: number[]): QuizGroupScore[] {
  const totals = new Map<HabitGroupId, { sum: number; count: number }>();
  QUIZ_ITEMS.forEach((item, index) => {
    const habit = habitById(item.habitId);
    if (!habit) return;
    const entry = totals.get(habit.group) ?? { sum: 0, count: 0 };
    entry.sum += clampChoice(answers[index]);
    entry.count += 1;
    totals.set(habit.group, entry);
  });

  const order = (group: HabitGroupId) => HABIT_GROUPS.findIndex((item) => item.id === group);

  return [...totals.entries()]
    .map(([group, entry]) => ({
      group,
      label: groupLabel(group),
      average: Math.round((entry.sum / entry.count) * 10) / 10,
      count: entry.count,
    }))
    .sort((a, b) => b.average - a.average || order(a.group) - order(b.group));
}

export type QuizTopHabit = { habit: Habit; score: number };

/** The habits with the highest answers. Ties keep the question order. */
export function topHabits(answers: number[], limit = 3): QuizTopHabit[] {
  const rows: { habit: Habit; score: number; index: number }[] = [];
  QUIZ_ITEMS.forEach((item, index) => {
    const habit = habitById(item.habitId);
    const score = clampChoice(answers[index]);
    if (habit && score > 0) rows.push({ habit, score, index });
  });

  return rows
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map(({ habit, score }) => ({ habit, score }));
}

/** Plain text result for copying. */
export function quizSummary(answers: number[]): string {
  const score = scoreQuiz(answers);
  const band = bandFor(score);
  const top = topHabits(answers);
  const groups = groupScores(answers).filter((row) => row.average > 0);
  const lines = [
    "Bad Eating Habits Quiz",
    `Score: ${score} out of ${MAX_SCORE}`,
    `Result: ${band.title}`,
    band.summary,
    "",
    "Change these first:",
  ];

  if (top.length) {
    top.forEach((row, index) => {
      lines.push(
        `${index + 1}. ${row.habit.title}: ${row.habit.fix} Try: ${row.habit.swaps[0]}.`
      );
    });
  } else {
    lines.push("No habit scored above Never.");
  }

  if (groups.length) {
    lines.push("", "Groups to watch:");
    groups.forEach((row) => lines.push(`- ${row.label}: ${row.average} out of 3`));
  }

  lines.push("", "General information only, not medical advice.");
  return lines.join("\n");
}
