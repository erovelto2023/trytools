import { PLAN_IDS, planRank, minimumPlanFor, type PlanId } from "./plans";

/**
 * Pure permission helpers shared by server pages and cards. Database access lives
 * in tool-access.ts so components can import these without pulling in Mongoose.
 */

/** Tool slug → the plans that can open it. An explicit empty array means disabled for everyone. */
export type ToolAccessMap = Record<string, PlanId[]>;

/** What a tool allows when an admin has not overridden it: its coded tier and everything above. */
export function defaultAccessFor(slug: string): PlanId[] {
  const minimum = minimumPlanFor(slug);
  return PLAN_IDS.filter((plan) => planRank(plan) >= planRank(minimum));
}

export function normalizeAccessMap(raw: unknown): ToolAccessMap {
  if (!raw || typeof raw !== "object") return {};
  const map: ToolAccessMap = {};

  for (const [slug, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) || !Array.isArray(value)) continue;
    map[slug] = PLAN_IDS.filter((plan) => value.includes(plan));
  }

  return map;
}

export function hasOverride(map: ToolAccessMap, slug: string): boolean {
  return Object.prototype.hasOwnProperty.call(map, slug);
}

export function accessFor(map: ToolAccessMap, slug: string): PlanId[] {
  return hasOverride(map, slug) ? map[slug] : defaultAccessFor(slug);
}

/** The cheapest plan that can open a tool, or null when it is switched off for everyone. */
export function lowestPlanFor(access: PlanId[]): PlanId | null {
  return access.length ? access[0] : null;
}

export function planCanOpen(access: PlanId[], plan: PlanId): boolean {
  return access.includes(plan);
}
