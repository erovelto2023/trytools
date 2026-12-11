import type { RitualPlan } from "./ritual";

/**
 * Plans live in this browser only. Nothing is sent to TryTools.
 * Local storage is not encrypted, and it goes away when site data is cleared.
 */
const KEY = "trytools-moon-ritual-v1";
const LIMIT = 60;

function isPlan(value: unknown): value is RitualPlan {
  if (!value || typeof value !== "object") return false;
  const plan = value as Partial<RitualPlan>;
  return (
    typeof plan.id === "string" &&
    typeof plan.title === "string" &&
    typeof plan.createdAt === "string" &&
    Array.isArray(plan.steps)
  );
}

export function readPlans(value: unknown): RitualPlan[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isPlan)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, LIMIT);
}

export function loadPlans(): RitualPlan[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    return readPlans(JSON.parse(raw));
  } catch {
    return [];
  }
}

function write(plans: RitualPlan[]): RitualPlan[] {
  const kept = [...plans].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, LIMIT);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* A full browser store keeps the current plan in memory. */
  }
  return kept;
}

/** Adds a plan, or replaces the saved copy with the same id. */
export function savePlan(plan: RitualPlan): RitualPlan[] {
  const plans = loadPlans();
  const index = plans.findIndex((item) => item.id === plan.id);
  if (index === -1) plans.unshift(plan);
  else plans[index] = plan;
  return write(plans);
}

export function removePlan(id: string): RitualPlan[] {
  return write(loadPlans().filter((plan) => plan.id !== id));
}

export function clearPlans(): RitualPlan[] {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* Nothing to remove. */
  }
  return [];
}

/** A copy with a new id and date, so the user can keep both versions. */
export function duplicatePlan(plan: RitualPlan): RitualPlan {
  return {
    ...plan,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    title: `${plan.title} (copy)`,
    steps: plan.steps.map((step) => ({ ...step, id: crypto.randomUUID(), done: false })),
    journal: "",
    journalPrompt: "",
  };
}

/** Saves a text file through the browser, with no server upload. */
export function downloadPlan(plan: RitualPlan, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const day = plan.createdAt.slice(0, 10);
  link.href = url;
  link.download = `moon-ritual-${day}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
