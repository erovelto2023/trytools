import { planRank, type PlanId } from "./plans";

/**
 * Saving (PDF, image or print) per tool. Opening a tool and saving its output
 * are separate rules: a tool can stay free to try while saving is limited.
 */
export type ExportRule = {
  /** Guests with no account can save. */
  guest: boolean;
  /** Signed-in Free members can save. */
  free: boolean;
};

export type ExportMap = Record<string, ExportRule>;

/** Everyone can save until an admin changes it. */
export const DEFAULT_EXPORT_RULE: ExportRule = { guest: true, free: true };

/** Pro and Premium always save. Free members and guests follow the rule. */
export function canSave(rule: ExportRule, plan: PlanId, signedIn: boolean): boolean {
  if (planRank(plan) >= planRank("pro")) return true;
  return signedIn ? rule.free : rule.guest;
}

/** Who is blocked, or null when this viewer can save. */
export function blockedFor(
  rule: ExportRule,
  plan: PlanId,
  signedIn: boolean
): "guest" | "free" | null {
  if (canSave(rule, plan, signedIn)) return null;
  return signedIn ? "free" : "guest";
}

export function normalizeExportMap(raw: unknown): ExportMap {
  if (!raw || typeof raw !== "object") return {};
  const map: ExportMap = {};

  for (const [slug, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) || !value || typeof value !== "object") continue;
    const rule = value as { guest?: unknown; free?: unknown };
    map[slug] = {
      guest: typeof rule.guest === "boolean" ? rule.guest : DEFAULT_EXPORT_RULE.guest,
      free: typeof rule.free === "boolean" ? rule.free : DEFAULT_EXPORT_RULE.free,
    };
  }

  return map;
}

export function hasExportOverride(map: ExportMap, slug: string): boolean {
  return Object.prototype.hasOwnProperty.call(map, slug);
}

export function exportRuleFor(map: ExportMap, slug: string): ExportRule {
  return hasExportOverride(map, slug) ? map[slug] : DEFAULT_EXPORT_RULE;
}

/** True when the rule limits saving for at least one viewer group. */
export function isExportLimited(rule: ExportRule): boolean {
  return !rule.guest || !rule.free;
}

/** What this tool asks for before it saves: an account, or a paid plan. */
export type SaveLimit = "account" | "pro";

/** The saving requirement for a tool, or null when everyone can save. */
export function saveLimitFor(rule: ExportRule): SaveLimit | null {
  if (!rule.free) return "pro";
  if (!rule.guest) return "account";
  return null;
}

export function saveLimitLabel(limit: SaveLimit): string {
  return limit === "pro" ? "Saving needs Pro" : "Saving needs an account";
}
