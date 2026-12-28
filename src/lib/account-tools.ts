/**
 * Tools that keep user data. Their data is stored in the signed-in user's
 * account, not in the browser, so a free account is required to save.
 */
export const ACCOUNT_TOOL_SLUGS = [
  "moon-ritual-planner",
  "sabbat-planner",
  "grimoire",
  "herb-notebook",
  "tarot-journal",
  "ritual-builder",
  "altar-inventory",
  "habit-breaker",
  "habit-tracker",
  "hunger-check",
  "entrepreneur-os",
] as const;

export type AccountToolSlug = (typeof ACCOUNT_TOOL_SLUGS)[number];

export function isAccountToolSlug(value: string): value is AccountToolSlug {
  return (ACCOUNT_TOOL_SLUGS as readonly string[]).includes(value);
}

export const ACCOUNT_TOOL_NAMES: Record<AccountToolSlug, string> = {
  "moon-ritual-planner": "Moon Ritual Planner",
  "sabbat-planner": "Sabbat Planner",
  grimoire: "Grimoire",
  "herb-notebook": "Herb and Incense Notebook",
  "tarot-journal": "Tarot Reflection Journal",
  "ritual-builder": "Ritual Builder",
  "altar-inventory": "Altar and Supply Inventory",
  "habit-breaker": "21-Day Habit Breaker",
  "habit-tracker": "Weekly Eating Habits Tracker",
  "hunger-check": "Habit or Hunger? Check-in",
  "entrepreneur-os": "The Entrepreneur OS",
};

/** The data tools save one JSON document per user and tool. */
export const MAX_TOOL_SAVE_BYTES = 4 * 1024 * 1024;
