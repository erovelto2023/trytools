/** The 15 free eating-habit tools, in the order the hub page shows them. */
export const HABIT_TOOL_SLUGS = [
  "habit-quiz",
  "habit-breaker",
  "habit-swaps",
  "bad-eating-habits-list",
  "habit-sorter",
  "habit-poster",
  "habit-tracker",
  "hunger-check",
  "habit-cost-calculator",
  "habit-symptom-checker",
  "habit-risk-snapshot",
  "kids-eating-habits",
  "pregnancy-eating-habits",
  "habit-presentation",
  "athletes-eating-habits",
] as const;

export type HabitToolSlug = (typeof HABIT_TOOL_SLUGS)[number];

export function isHabitToolSlug(value: string): value is HabitToolSlug {
  return (HABIT_TOOL_SLUGS as readonly string[]).includes(value);
}
