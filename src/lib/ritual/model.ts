/**
 * Ritual Builder: practical, editable practice plans from a small set of
 * templates and rules. No AI, no outcome claims, no required purchases.
 *
 * Steps only use safe, ordinary actions: sitting, breathing naturally,
 * noticing, writing, or placing a small object. Nothing here tells a user to
 * burn, ingest or apply a substance.
 */

export type ThemeId =
  | "pause"
  | "focus"
  | "gratitude"
  | "creativity"
  | "letting-go"
  | "transition"
  | "rest"
  | "connection"
  | "custom";

export const THEMES: { id: ThemeId; label: string; line: string }[] = [
  { id: "pause", label: "Pause and reset", line: "A short stop between one thing and the next." },
  { id: "focus", label: "Focus", line: "One clear point of attention for a while." },
  { id: "gratitude", label: "Gratitude", line: "Notice a few things you value." },
  { id: "creativity", label: "Creativity", line: "Make one small thing with no standard to meet." },
  { id: "letting-go", label: "Letting go", line: "Name something to set down, in your own time." },
  { id: "transition", label: "Marking a transition", line: "Notice an ending and a beginning." },
  { id: "rest", label: "Rest and self-compassion", line: "Lower the demands for a few minutes." },
  { id: "connection", label: "Connection or remembrance", line: "Hold a person, place or memory in mind." },
  { id: "custom", label: "My own theme", line: "Use your own words." },
];

export type Minutes = 2 | 5 | 10 | 20 | 30;
export const MINUTES: Minutes[] = [2, 5, 10, 20, 30];

export type Setting = "shared" | "private" | "outdoors" | "travel" | "custom" | "";
export const SETTINGS: { id: Exclude<Setting, "">; label: string }[] = [
  { id: "shared", label: "Shared room" },
  { id: "private", label: "Private room" },
  { id: "outdoors", label: "Outdoors" },
  { id: "travel", label: "Travel or away from home" },
  { id: "custom", label: "Other place" },
];

export type Budget = "none" | "on-hand" | "limit" | "";
export const BUDGETS: { id: Exclude<Budget, "">; label: string }[] = [
  { id: "none", label: "No cost" },
  { id: "on-hand", label: "Use what I have" },
  { id: "limit", label: "Set a small limit" },
];

export type SupplyId = "none" | "paper" | "object" | "led-candle" | "other";
export const SUPPLIES: { id: SupplyId; label: string }[] = [
  { id: "none", label: "No supplies" },
  { id: "paper", label: "Paper and pen" },
  { id: "object", label: "A personal object" },
  { id: "led-candle", label: "An LED candle" },
  { id: "other", label: "Something else I have" },
];

export type Movement = "seated" | "minimal" | "standing" | "any";
export const MOVEMENTS: { id: Movement; label: string }[] = [
  { id: "seated", label: "Seated" },
  { id: "minimal", label: "Minimal movement" },
  { id: "standing", label: "Standing is fine" },
  { id: "any", label: "No preference" },
];

export type SensoryId = "quiet" | "fragrance-free" | "low-light" | "no-flame" | "no-words";
export const SENSORY: { id: SensoryId; label: string }[] = [
  { id: "quiet", label: "Quiet" },
  { id: "fragrance-free", label: "Fragrance-free" },
  { id: "low-light", label: "Low light" },
  { id: "no-flame", label: "No open flame" },
  { id: "no-words", label: "No spoken words" },
];

export type Privacy = "understated" | "no-setup" | "any";
export const PRIVACY: { id: Privacy; label: string }[] = [
  { id: "understated", label: "Silent and understated" },
  { id: "no-setup", label: "No visible setup" },
  { id: "any", label: "No preference" },
];

export type Setup = {
  minutes: Minutes;
  setting: Setting;
  budget: Budget;
  budgetNote: string;
  supplies: SupplyId[];
  supplyNote: string;
  movement: Movement;
  sensory: SensoryId[];
  privacy: Privacy;
};

export type StepStatus = "todo" | "done" | "skipped" | "changed";

export type Step = {
  id: string;
  title: string;
  text: string;
  minutes: number;
  why: string;
  status: StepStatus;
};

export type Plan = {
  id: string;
  title: string;
  themeId: ThemeId;
  intention: string;
  setup: Setup;
  steps: Step[];
  reflection: string;
  createdAt: string;
  updatedAt: string;
};

export type Saved = {
  plans: Plan[];
  lastBackupAt: string;
};

export const EMPTY_SAVED: Saved = { plans: [], lastBackupAt: "" };

export const MAX_PLANS = 500;
export const MAX_TEXT = 200_000;
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;

export const DEFAULT_SETUP: Setup = {
  minutes: 10,
  setting: "private",
  budget: "none",
  budgetNote: "",
  supplies: ["none"],
  supplyNote: "",
  movement: "any",
  sensory: [],
  privacy: "any",
};

export const REFLECTION_PROMPTS = [
  "What did you notice?",
  "Which part felt useful, neutral or not for you?",
  "Is there anything you would change next time?",
  "Is there one small practical action you want to take?",
];

function nowIso(): string {
  return new Date().toISOString();
}

export function newStep(patch: Partial<Step> = {}): Step {
  return {
    id: crypto.randomUUID(),
    title: "",
    text: "",
    minutes: 1,
    why: "",
    status: "todo",
    ...patch,
  };
}

export function totalMinutes(steps: Step[]): number {
  return steps.reduce((sum, step) => sum + (Number.isFinite(step.minutes) ? Math.max(0, step.minutes) : 0), 0);
}

export function themeLabel(id: string): string {
  return THEMES.find((theme) => theme.id === id)?.label ?? "My own theme";
}

export function budgetLabel(setup: Setup): string {
  if (setup.budget === "none") return "No cost";
  if (setup.budget === "on-hand") return "Only what you already have";
  if (setup.budget === "limit") return setup.budgetNote ? `Small budget: ${setup.budgetNote}` : "Small budget";
  return "Budget not set";
}

export function movementLabel(id: Movement): string {
  return MOVEMENTS.find((item) => item.id === id)?.label ?? "No preference";
}

export function setupSummary(setup: Setup): string[] {
  const items = [
    `${setup.minutes} minutes`,
    SETTINGS.find((item) => item.id === setup.setting)?.label,
    setup.budget === "none" ? "no cost" : undefined,
    setup.supplies.includes("none") || setup.supplies.length === 0 ? "no supplies" : undefined,
    setup.movement !== "any" ? movementLabel(setup.movement).toLowerCase() : undefined,
    ...setup.sensory.map((id) => SENSORY.find((item) => item.id === id)?.label?.toLowerCase()),
    setup.privacy !== "any" ? PRIVACY.find((item) => item.id === setup.privacy)?.label?.toLowerCase() : undefined,
  ].filter((item): item is string => Boolean(item));
  return [...new Set(items)];
}

/* ---------- Generation ---------- */

function usesPaper(setup: Setup): boolean {
  return setup.supplies.includes("paper");
}

function hasObject(setup: Setup): boolean {
  return setup.supplies.includes("object");
}

function isQuiet(setup: Setup): boolean {
  return setup.sensory.includes("quiet") || setup.sensory.includes("no-words");
}

function noFlame(setup: Setup): boolean {
  return setup.sensory.includes("no-flame") || setup.supplies.includes("none");
}

function actionText(theme: ThemeId, setup: Setup): string {
  const seated = setup.movement === "seated" || setup.movement === "minimal";
  const quiet = isQuiet(setup);
  const paper = usesPaper(setup);
  const object = hasObject(setup);
  const understated = setup.setting === "shared" || setup.privacy === "no-setup";

  const tail: string[] = [];
  if (seated) tail.push("Stay seated; nothing here needs standing or walking.");
  if (understated) tail.push("Keep your movements small and quiet.");
  if (quiet) tail.push("You can do this in silence, with no spoken words.");
  if (paper) tail.push("You can write on the paper if you like.");
  if (object) tail.push("You can hold the object you chose, or leave it nearby.");

  const core: Record<ThemeId, string> = {
    pause: "Take three natural breaths. With each one, let your shoulders drop a little. Notice one thing in the room and let it be enough.",
    focus: "Choose one word that names what you want to give attention to. Repeat it to yourself a few times, slowly, then rest your attention on a single point in front of you.",
    gratitude: "Name three small things you value today. They can be ordinary: a warm drink, a message, a working lamp. Let each one sit for a moment before the next.",
    creativity: "Make one small thing without judging it: a few lines on paper, a simple shape, or a short phrase. There is no standard to meet.",
    "letting-go": "Name one thing you are ready to set down. Write it, or hold it in mind. Then place it aside, or picture setting it on a shelf, for now.",
    transition: "Name what is ending and what is beginning. Mark the change with one small gesture: a step, a closed notebook, or a hand on the table.",
    rest: "Let your hands rest. Let your jaw loosen. Spend the time without a task. If your mind drifts, return to one slow, comfortable breath.",
    connection: "Hold a person, place or memory in mind. Picture one detail you value. Sit with it quietly, without needing to do anything more.",
    custom: "Return to your own intention. Notice what it brings up, then choose one small action that fits this moment.",
  };
  return [core[theme], ...tail].join(" ");
}

function themeCore(theme: ThemeId, intention: string): string {
  if (theme !== "custom") return THEMES.find((item) => item.id === theme)?.line ?? "";
  return intention.trim() || "Your own theme, in your own words.";
}

type Skeleton = { key: string; minutes: number }[];

const SKELETONS: Record<Minutes, Skeleton> = {
  2: [
    { key: "arrive", minutes: 1 },
    { key: "action", minutes: 1 },
  ],
  5: [
    { key: "arrive", minutes: 1 },
    { key: "name", minutes: 1 },
    { key: "action", minutes: 2 },
    { key: "close", minutes: 1 },
  ],
  10: [
    { key: "arrive", minutes: 1 },
    { key: "name", minutes: 1 },
    { key: "action", minutes: 3 },
    { key: "notice", minutes: 2 },
    { key: "close", minutes: 2 },
    { key: "next", minutes: 1 },
  ],
  20: [
    { key: "arrive", minutes: 2 },
    { key: "prepare", minutes: 2 },
    { key: "name", minutes: 2 },
    { key: "action", minutes: 5 },
    { key: "notice", minutes: 4 },
    { key: "close", minutes: 3 },
    { key: "next", minutes: 2 },
  ],
  30: [
    { key: "arrive", minutes: 2 },
    { key: "prepare", minutes: 3 },
    { key: "name", minutes: 3 },
    { key: "action", minutes: 7 },
    { key: "deepen", minutes: 5 },
    { key: "notice", minutes: 5 },
    { key: "close", minutes: 3 },
    { key: "next", minutes: 2 },
  ],
};

function stepFor(key: string, setup: Setup, theme: ThemeId, intention: string): Step {
  const understated = setup.setting === "shared" || setup.privacy === "no-setup";
  const seated = setup.movement === "seated" || setup.movement === "minimal";
  const quiet = isQuiet(setup);

  switch (key) {
    case "arrive":
      return newStep({
        title: "Arrive",
        text: seated
          ? "Sit in a comfortable position. Put both feet down and let your hands rest. Take one natural breath before you start."
          : "Stand or sit in a comfortable position. Let your hands rest. Take one natural breath before you start.",
        minutes: 0,
        why: seated
          ? "A seated start avoids standing, and one breath needs no setup."
          : "A simple start needs no supplies and settles attention.",
      });
    case "prepare":
      return newStep({
        title: "Make a little space",
        text: understated
          ? "Choose one small, quiet spot. Move nothing that would be noticed, and keep everything you need within reach."
          : "Choose one small spot and put your supplies there. You do not need an altar or a special arrangement.",
        minutes: 0,
        why: "A small area is enough. Nothing is required here.",
      });
    case "name":
      return newStep({
        title: "Name your intention",
        text: quiet
          ? "Say your intention silently. If you like, repeat it once more, slowly. Keep it to one sentence."
          : "Say your intention quietly or silently. Keep it to one sentence. You can change the words later.",
        minutes: 0,
        why: "A short intention keeps the practice focused without prescribing beliefs.",
      });
    case "action":
      return newStep({
        title: "Practice",
        text: actionText(theme, setup),
        minutes: 0,
        why: `${themeCore(theme, intention)} The action is optional and easy to adapt.`,
      });
    case "deepen":
      return newStep({
        title: "Stay a little longer (optional)",
        text: "If it suits you, stay with the same focus for a while. If not, move on to the next step. There is nothing to finish.",
        minutes: 0,
        why: "This step only exists to fill a longer time budget. Skip it if you prefer.",
      });
    case "notice":
      return newStep({
        title: "Notice",
        text: "Notice what you feel or think now, without judging it. You can write it down, or keep it in mind.",
        minutes: 0,
        why: "Noticing keeps the practice reflective rather than predictive.",
      });
    case "close":
      return newStep({
        title: "Close the practice",
        text: quiet
          ? "Take one more natural breath, then let the practice end. Nothing needs to be said or shown."
          : "Take one more natural breath and say quietly, if you wish, that this practice is complete.",
        minutes: 0,
        why: "A clear end keeps the practice short and contained.",
      });
    case "next":
      return newStep({
        title: "Choose one small next step (optional)",
        text: "If you want, choose one ordinary action for later today. Keep it small and practical.",
        minutes: 0,
        why: "A practical next step is optional and owned by you.",
      });
    default:
      return newStep({ title: "Step", text: "", minutes: 1, why: "" });
  }
}

export function generateSteps(theme: ThemeId, setup: Setup, intention: string): Step[] {
  return SKELETONS[setup.minutes].map((entry) => {
    const step = stepFor(entry.key, setup, theme, intention);
    return { ...step, minutes: entry.minutes };
  });
}

export function planExplanation(theme: ThemeId, setup: Setup): string {
  const parts = setupSummary(setup);
  return `Built for ${parts.join(", ")}. Every step is editable, and you can skip any step. ${themeCore(
    theme,
    ""
  )}`;
}

export function newPlan(theme: ThemeId = "pause", setup: Setup = DEFAULT_SETUP, intention = ""): Plan {
  const stamp = nowIso();
  return {
    id: crypto.randomUUID(),
    title: `${themeLabel(theme)} practice`,
    themeId: theme,
    intention,
    setup: { ...setup, supplies: [...setup.supplies], sensory: [...setup.sensory] },
    steps: generateSteps(theme, setup, intention),
    reflection: "",
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function blankTemplate(plan: Plan): Plan {
  const stamp = nowIso();
  return {
    ...plan,
    id: crypto.randomUUID(),
    title: `${themeLabel(plan.themeId)} template`,
    intention: "",
    reflection: "",
    steps: plan.steps.map((step) => ({ ...step, id: crypto.randomUUID(), status: "todo" })),
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function duplicatePlan(plan: Plan): Plan {
  const stamp = nowIso();
  return {
    ...plan,
    id: crypto.randomUUID(),
    steps: plan.steps.map((step) => ({ ...step, id: crypto.randomUUID() })),
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function regenerate(plan: Plan, patch: Partial<Setup>): Plan {
  const setup: Setup = {
    ...plan.setup,
    ...patch,
    supplies: patch.supplies ? [...patch.supplies] : [...plan.setup.supplies],
    sensory: patch.sensory ? [...patch.sensory] : [...plan.setup.sensory],
  };
  return {
    ...plan,
    setup,
    steps: generateSteps(plan.themeId, setup, plan.intention),
    updatedAt: nowIso(),
  };
}

export function shorterPlan(plan: Plan): Plan {
  const order = MINUTES;
  const index = order.indexOf(plan.setup.minutes);
  return regenerate(plan, { minutes: order[Math.max(0, index - 1)] });
}

export function fewerSteps(plan: Plan): Plan {
  return {
    ...plan,
    steps: plan.steps.filter(
      (step) =>
        !["Stay a little longer (optional)", "Make a little space", "Choose one small next step (optional)"].includes(
          step.title
        )
    ),
    updatedAt: nowIso(),
  };
}

export function formatDay(value: string): string {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value: string): string {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ---------- Export ---------- */

export function buildBackup(saved: Saved): string {
  return JSON.stringify(
    { schema: "trytools-ritual-builder", version: 1, exportedAt: nowIso(), plans: saved.plans },
    null,
    2
  );
}

export function toMarkdown(plans: Plan[]): string {
  const lines = [
    "# Ritual Builder plans",
    "",
    "Exported from TryTools Ritual Builder. Private notes. Keep this file safe.",
    "",
    "Suggestions are editable starting points. No outcome is promised.",
    "",
  ];
  for (const plan of plans) {
    lines.push(`## ${plan.title || "Untitled practice"}`, "");
    lines.push(`- Theme: ${themeLabel(plan.themeId)}`);
    if (plan.intention) lines.push(`- Intention: ${plan.intention}`);
    lines.push(`- Time budget: ${plan.setup.minutes} minutes`);
    lines.push(`- Built for: ${setupSummary(plan.setup).join(", ")}`);
    lines.push(`- Saved: ${formatDay(plan.createdAt)}`);
    lines.push("");
    for (const step of plan.steps) {
      lines.push(
        `### ${step.title || "Step"} (${step.minutes} min${step.status !== "todo" ? `, ${step.status}` : ""})`
      );
      if (step.text) lines.push(step.text);
      if (step.why) lines.push(`*Why:* ${step.why}`);
      lines.push("");
    }
    if (plan.reflection.trim()) lines.push("### Reflection", "", plan.reflection, "");
  }
  lines.push("---");
  lines.push("No special supplies or beliefs are required. Outcomes are not promised.");
  return lines.join("\n");
}

export type PdfBlock =
  | { kind: "title"; text: string }
  | { kind: "meta"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string; muted?: boolean }
  | { kind: "list"; items: string[] }
  | { kind: "footer"; text: string };

export function buildPlanPdfBlocks(plan: Plan): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  blocks.push({ kind: "title", text: plan.title || "Ritual plan" });
  blocks.push({ kind: "meta", text: `Theme: ${themeLabel(plan.themeId)}  ·  ${plan.setup.minutes} minutes` });
  if (plan.intention.trim()) blocks.push({ kind: "meta", text: `Intention: ${plan.intention}` });
  blocks.push({ kind: "meta", text: `Built for: ${setupSummary(plan.setup).join(", ")}` });
  blocks.push({ kind: "meta", text: planExplanation(plan.themeId, plan.setup) });

  for (const step of plan.steps) {
    blocks.push({
      kind: "heading",
      text: `${step.title || "Step"} — ${step.minutes} min${step.status !== "todo" ? ` (${step.status})` : ""}`,
    });
    if (step.text.trim()) blocks.push({ kind: "paragraph", text: step.text });
    if (step.why.trim()) blocks.push({ kind: "paragraph", text: `Why this step: ${step.why}`, muted: true });
  }

  if (plan.reflection.trim()) {
    blocks.push({ kind: "heading", text: "Reflection" });
    blocks.push({ kind: "paragraph", text: plan.reflection });
  }

  blocks.push({
    kind: "footer",
    text: "Exported from TryTools Ritual Builder. Optional, editable suggestions. No outcome is promised. No special supplies or beliefs are required.",
  });
  return blocks;
}

/* ---------- Parsing a saved store ---------- */

export function readPlan(value: unknown): Plan | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const setupRaw = (raw.setup ?? {}) as Record<string, unknown>;
  const minutes = [2, 5, 10, 20, 30].includes(Number(setupRaw.minutes)) ? (Number(setupRaw.minutes) as Minutes) : 10;
  const setup: Setup = {
    minutes,
    setting: (SETTINGS.some((item) => item.id === setupRaw.setting) ? setupRaw.setting : "") as Setting,
    budget: (BUDGETS.some((item) => item.id === setupRaw.budget) ? setupRaw.budget : "none") as Budget,
    budgetNote: typeof setupRaw.budgetNote === "string" ? setupRaw.budgetNote.slice(0, 200) : "",
    supplies: Array.isArray(setupRaw.supplies)
      ? (setupRaw.supplies.filter((item) => SUPPLIES.some((supply) => supply.id === item)) as SupplyId[])
      : ["none"],
    supplyNote: typeof setupRaw.supplyNote === "string" ? setupRaw.supplyNote.slice(0, 200) : "",
    movement: (MOVEMENTS.some((item) => item.id === setupRaw.movement) ? setupRaw.movement : "any") as Movement,
    sensory: Array.isArray(setupRaw.sensory)
      ? (setupRaw.sensory.filter((item) => SENSORY.some((sense) => sense.id === item)) as SensoryId[])
      : [],
    privacy: (PRIVACY.some((item) => item.id === setupRaw.privacy) ? setupRaw.privacy : "any") as Privacy,
  };
  const stamp = nowIso();
  const steps: Step[] = Array.isArray(raw.steps)
    ? raw.steps.slice(0, 40).map((item) => {
        const step = (item ?? {}) as Record<string, unknown>;
        return {
          id: typeof step.id === "string" && step.id ? step.id : crypto.randomUUID(),
          title: typeof step.title === "string" ? step.title.slice(0, 200) : "",
          text: typeof step.text === "string" ? step.text.slice(0, 8000) : "",
          minutes: Math.min(120, Math.max(0, Number(step.minutes) || 0)),
          why: typeof step.why === "string" ? step.why.slice(0, 1000) : "",
          status: (["todo", "done", "skipped", "changed"].includes(String(step.status))
            ? step.status
            : "todo") as StepStatus,
        };
      })
    : [];
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    title: typeof raw.title === "string" ? raw.title.slice(0, 200) : "",
    themeId: (THEMES.some((theme) => theme.id === raw.themeId) ? raw.themeId : "custom") as ThemeId,
    intention: typeof raw.intention === "string" ? raw.intention.slice(0, 2000) : "",
    setup,
    steps,
    reflection: typeof raw.reflection === "string" ? raw.reflection.slice(0, 200_000) : "",
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : stamp,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : stamp,
  };
}
