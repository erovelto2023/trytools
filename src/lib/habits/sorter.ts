/**
 * Pure helpers for the "Good or Bad? Habit Sorter" tool. Each round is built
 * from a seed so the same round number always gives the same set of items.
 */
import { GOOD_HABITS, HABITS, type Habit } from "./habits";

export type SortItem = {
  /** Unique per item, such as "bad:sugary-drinks" or "good:3". */
  id: string;
  text: string;
  isGood: boolean;
  /** One short line that explains the answer. */
  reason: string;
  /** Set for bad habits. */
  habit?: Habit;
};

function random(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A deterministic shuffle: the same seed and list always give the same order. */
export function seededShuffle<T>(items: T[], seed: number): T[] {
  const next = random(seed);
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const pick = Math.floor(next() * (index + 1));
    [copy[index], copy[pick]] = [copy[pick], copy[index]];
  }
  return copy;
}

function badItem(habit: Habit): SortItem {
  return {
    id: `bad:${habit.id}`,
    text: habit.title,
    isGood: false,
    reason: habit.why,
    habit,
  };
}

function goodItem(text: string, index: number): SortItem {
  return {
    id: `good:${index}`,
    text,
    isGood: true,
    reason: "This is a helpful habit. It supports steady energy and regular meals.",
  };
}

/** Build a mixed set: half bad habits, half good habits, shuffled. */
function mixedSet(seed: number, count: number): SortItem[] {
  const badCount = Math.ceil(count / 2);
  const goodCount = count - badCount;
  const bad = seededShuffle(HABITS, seed * 7 + 1)
    .slice(0, Math.min(badCount, HABITS.length))
    .map(badItem);
  const good = seededShuffle(GOOD_HABITS, seed * 13 + 3)
    .slice(0, goodCount)
    .map(goodItem);
  return seededShuffle([...bad, ...good], seed * 31 + 5);
}

/** One sorting round for the interactive game. */
export function sortRound(round: number, count = 10): SortItem[] {
  return mixedSet(Math.max(0, Math.floor(round)), count);
}

/** The items for a printable worksheet. */
export function worksheetItems(seed: number, count = 12): SortItem[] {
  return mixedSet(Math.max(0, Math.floor(seed)), count);
}

export function answerLabel(isGood: boolean): string {
  return isGood ? "Good habit" : "Bad habit";
}

export function isCorrect(item: SortItem, answer: "good" | "bad"): boolean {
  return (answer === "good") === item.isGood;
}
