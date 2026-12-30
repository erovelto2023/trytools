import { WORD_LAB_TOOLS } from "./wordlab/catalog";
import { CARD_TOOLS } from "./cards/catalog";
import { BOARD_TOOLS } from "./boards/catalog";

export type PlanId = "free" | "pro" | "premium";
export type PlanStatus = "active" | "trialing" | "past_due" | "canceled" | "expired";

export const PLAN_IDS: PlanId[] = ["free", "pro", "premium"];
export const PLAN_STATUSES: PlanStatus[] = [
  "active",
  "trialing",
  "past_due",
  "canceled",
  "expired",
];

/**
 * The cheapest membership that includes each tool. Tools that are not listed
 * here are free, so new tools stay open until they are deliberately tiered.
 */
export const TOOL_MIN_PLAN: Record<string, PlanId> = {
  "word-counter": "free",
  "case-converter": "free",
  "text-cleaner": "free",
  "slug-generator": "free",
  "lorem-ipsum": "free",
  "json-formatter": "free",
  base64: "free",
  "url-encoder": "free",
  "color-converter": "free",
  "timestamp-converter": "free",
  "percentage-calculator": "free",
  "bmi-calculator": "free",
  "password-generator": "free",
  "qr-code": "free",
  "merge-split-pdf": "free",
  "invoice-generator": "free",
  "habit-quiz": "free",
  "habit-breaker": "free",
  "habit-swaps": "free",
  "bad-eating-habits-list": "free",
  "habit-sorter": "free",
  "habit-poster": "free",
  "habit-tracker": "free",
  "hunger-check": "free",
  "habit-cost-calculator": "free",
  "wedding-budget-calculator": "free",
  "place-card-maker": "free",
  "habit-symptom-checker": "free",
  "habit-risk-snapshot": "free",
  "kids-eating-habits": "free",
  "pregnancy-eating-habits": "free",
  "habit-presentation": "free",
  "athletes-eating-habits": "free",
  "word-search-maker": "free",
  "crossword-maker": "free",
  "double-puzzle-maker": "free",
  "fallen-phrase-maker": "free",
  "math-squares-maker": "free",
  "letter-tiles-maker": "free",
  "cryptogram-maker": "free",
  "number-blocks-maker": "free",
  ...Object.fromEntries(WORD_LAB_TOOLS.map((tool) => [tool.slug, "free" as PlanId])),
  ...Object.fromEntries(CARD_TOOLS.map((tool) => [tool.slug, "free" as PlanId])),
  ...Object.fromEntries(BOARD_TOOLS.map((tool) => [tool.slug, "free" as PlanId])),
  "text-to-speech": "pro",
  "hash-generator": "pro",
  "uuid-generator": "pro",
  "csv-json": "pro",
  "unit-converter": "pro",
  "images-to-pdf": "free",
  "pdf-to-images": "free",
  "html-to-exe": "free",
  "image-compressor": "pro",
  "image-resizer": "pro",
  "image-to-base64": "pro",
  "moon-ritual-planner": "free",
  "sabbat-planner": "free",
  grimoire: "free",
  "herb-notebook": "free",
  "tarot-journal": "free",
  "ritual-builder": "free",
  "altar-inventory": "free",
  "meditation-timer": "free",
  "dream-journal": "free",
  "water-intake-calculator": "free",
  "sleep-calculator": "free",
  "doctor-visit-prep": "free",
  "grief-loss-workbook": "free",
  "self-care-plan-builder": "free",
  "stress-burnout-checkin": "free",
  "grounding-54321": "free",
  "adventure-game-studio": "pro",
  clipwright: "free",
  campaignlane: "premium",
};

export type PlanLimits = {
  studioProjects: string;
  campaignBriefs: string;
  bookStudio: boolean;
  apiAccess: boolean;
  support: string;
};

export type Plan = {
  id: PlanId;
  name: string;
  price: number;
  priceLabel: string;
  blurb: string;
  highlights: string[];
  limits: PlanLimits;
  checkoutEnv: string | null;
  productEnv: string[];
};

export const plans: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    price: 0,
    priceLabel: "Free forever",
    blurb: "The everyday browser tools, with a dashboard to keep them close.",
    highlights: [
      "Every free browser tool — text, JSON, puzzles and generators",
      "Save favourites to your dashboard",
      "Files never leave your device",
      "Community support",
    ],
    limits: {
      studioProjects: "—",
      campaignBriefs: "—",
      bookStudio: false,
      apiAccess: false,
      support: "Community",
    },
    checkoutEnv: null,
    productEnv: [],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: 19,
    priceLabel: "$19 / month",
    blurb: "The producer toolkit: image, developer and game-building tools.",
    highlights: [
      "Everything in Free",
      "The Pro tools — images, hashing, UUIDs, CSV and the game studio",
      "Adventure Game Studio with HTML export",
      "20 studio projects",
      "Email support",
    ],
    limits: {
      studioProjects: "20",
      campaignBriefs: "—",
      bookStudio: false,
      apiAccess: false,
      support: "Email",
    },
    checkoutEnv: "NEXT_PUBLIC_CHECKOUT_PRO_URL",
    productEnv: ["GROOVESELL_PRODUCT_PRO", "SCALE_PRODUCT_PRO"],
  },
  premium: {
    id: "premium",
    name: "Premium",
    price: 49,
    priceLabel: "$49 / month",
    blurb: "The full studio: AI campaigns, books and everything in Pro.",
    highlights: [
      "Everything in Pro",
      "CampaignLane AI Studio with all specialist roles",
      "KDP Book Studio and the Book Builder (PDF + EPUB)",
      "Unlimited campaign briefs and studio projects",
      "API access and priority support",
    ],
    limits: {
      studioProjects: "Unlimited",
      campaignBriefs: "Unlimited",
      bookStudio: true,
      apiAccess: true,
      support: "Priority",
    },
    checkoutEnv: "NEXT_PUBLIC_CHECKOUT_PREMIUM_URL",
    productEnv: ["GROOVESELL_PRODUCT_PREMIUM", "SCALE_PRODUCT_PREMIUM"],
  },
};

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = {
  active: "Active",
  trialing: "Trialing",
  past_due: "Past due",
  canceled: "Canceled",
  expired: "Expired",
};

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && (PLAN_IDS as string[]).includes(value);
}

export function isPlanStatus(value: unknown): value is PlanStatus {
  return typeof value === "string" && (PLAN_STATUSES as string[]).includes(value);
}

export function planRank(plan: PlanId): number {
  return PLAN_IDS.indexOf(plan);
}

export function planLabel(plan: PlanId): string {
  return plans[plan].name;
}

export function minimumPlanFor(slug: string): PlanId {
  return TOOL_MIN_PLAN[slug] ?? "free";
}

export function canAccessTool(plan: PlanId, slug: string): boolean {
  return planRank(plan) >= planRank(minimumPlanFor(slug));
}

export function toolsIncludedIn(plan: PlanId): number {
  return Object.values(TOOL_MIN_PLAN).filter((required) => planRank(required) <= planRank(plan)).length;
}

export type PlanHolder = {
  plan?: PlanId | null;
  planStatus?: PlanStatus | null;
  planRenewsAt?: Date | string | null;
  suspended?: boolean | null;
  role?: string | null;
};

/**
 * What a user can actually use right now. Admins get everything, suspended
 * accounts and lapsed renewals fall back to free.
 */
export function effectivePlan(user?: PlanHolder | null): PlanId {
  if (!user) return "free";
  if (user.role === "admin") return "premium";
  if (user.suspended) return "free";

  const plan = isPlanId(user.plan) ? user.plan : "free";
  if (plan === "free") return "free";

  if (user.planStatus === "expired") return "free";

  if (user.planRenewsAt) {
    const renewsAt = new Date(user.planRenewsAt).getTime();
    if (Number.isFinite(renewsAt) && renewsAt < Date.now()) return "free";
  }

  return plan;
}

export function planBadgeClass(plan: PlanId): string {
  if (plan === "premium") return "bg-violet-50 text-violet-700 ring-violet-200";
  if (plan === "pro") return "bg-brand-50 text-brand-700 ring-brand-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

/** Checkout link from the environment, or null when billing is not wired yet. */
export function checkoutUrl(plan: PlanId): string | null {
  if (plan === "free") return null;
  const value =
    plan === "pro"
      ? process.env.NEXT_PUBLIC_CHECKOUT_PRO_URL
      : process.env.NEXT_PUBLIC_CHECKOUT_PREMIUM_URL;
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
