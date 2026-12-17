/**
 * The grouping and level logic behind the Health Risk Snapshot. It only
 * reflects the habits the user ticked. It is not a diagnosis.
 */

import { HABITS, HABIT_GROUPS, type Habit, type HabitGroupId } from "./habits";

export type RiskLevel = "none" | "low" | "medium" | "high";

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  none: "Not ticked",
  low: "Low",
  medium: "Medium",
  high: "High",
};

/** Overall level from the number of ticked habits: 0 none, 1–2 low, 3–6 medium, 7+ high. */
export function overallLevel(count: number): RiskLevel {
  if (count <= 0) return "none";
  if (count <= 2) return "low";
  if (count <= 6) return "medium";
  return "high";
}

export type RiskGroupRow = {
  group: HabitGroupId;
  label: string;
  count: number;
  level: RiskLevel;
  habits: string[];
};

export type RiskStep = { habit: Habit; step: string };

export type RiskSnapshot = {
  total: number;
  level: RiskLevel;
  levelLabel: string;
  /** Every group, with the most ticked first. */
  groups: RiskGroupRow[];
  /** Up to three groups with the most ticked habits. */
  topAreas: RiskGroupRow[];
  /** Up to three first steps: the fix for the first ticked habits. */
  steps: RiskStep[];
};

/** Group rows for the ticked habit ids, most ticked group first. */
export function groupRows(selectedIds: string[]): RiskGroupRow[] {
  const chosen = new Set(selectedIds);
  const order = (group: HabitGroupId) => HABIT_GROUPS.findIndex((item) => item.id === group);

  return HABIT_GROUPS.map((group) => {
    const habits = HABITS.filter((habit) => habit.group === group.id && chosen.has(habit.id));
    return {
      group: group.id,
      label: group.label,
      count: habits.length,
      level: overallLevel(habits.length),
      habits: habits.map((habit) => habit.title),
    };
  }).sort((a, b) => b.count - a.count || order(a.group) - order(b.group));
}

export function buildSnapshot(selectedIds: string[]): RiskSnapshot {
  const chosen = new Set(selectedIds);
  const picked = HABITS.filter((habit) => chosen.has(habit.id));
  const groups = groupRows(selectedIds);
  const level = overallLevel(picked.length);

  return {
    total: picked.length,
    level,
    levelLabel: RISK_LEVEL_LABELS[level],
    groups,
    topAreas: groups.filter((row) => row.count > 0).slice(0, 3),
    steps: picked.slice(0, 3).map((habit) => ({ habit, step: habit.fix })),
  };
}

/** Plain text snapshot for copying. */
export function snapshotSummary(snapshot: RiskSnapshot): string {
  const lines = [
    "Health Risk Snapshot",
    `Selected habits: ${snapshot.total}`,
    `Overall level: ${snapshot.levelLabel}`,
  ];

  const active = snapshot.groups.filter((row) => row.count > 0);
  if (active.length) {
    lines.push("", "Areas:");
    active.forEach((row) =>
      lines.push(`- ${row.label}: ${row.count} (${RISK_LEVEL_LABELS[row.level]})`)
    );
  }

  if (snapshot.steps.length) {
    lines.push("", "First steps:");
    snapshot.steps.forEach((row, index) =>
      lines.push(`${index + 1}. ${row.habit.title}: ${row.step}`)
    );
  }

  lines.push(
    "",
    "This snapshot is a prompt for reflection. It is not a diagnosis or medical advice. Talk to a doctor or dietitian about your own health."
  );
  return lines.join("\n");
}
