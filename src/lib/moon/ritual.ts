/**
 * The ritual planner uses a small set of written steps and fixed rules, not AI.
 * Every suggestion is a starting point: the plan is editable, and no step claims
 * an outcome. Moon associations are framing only.
 */

export type PhaseId = "new" | "waxing" | "full" | "waning" | "none";
export type TimeChoice = 5 | 10 | 20 | 30;
export type ExperienceId = "new" | "some" | "custom";
export type SettingId = "indoor" | "outdoor" | "either";
export type SuppliesId = "none" | "paper" | "candle" | "items" | "own";
export type MovementId = "seated" | "either" | "standing";
export type SensoryId = "none" | "lowlight" | "lowsound" | "scentfree";

export type PlanInput = {
  phase: PhaseId;
  themeId: string;
  intention: string;
  minutes: TimeChoice;
  experience: ExperienceId;
  setting: SettingId;
  supplies: SuppliesId;
  flameFree: boolean;
  movement: MovementId;
  sensory: SensoryId;
};

export type PlanStep = {
  id: string;
  title: string;
  instruction: string;
  minutes: number;
  done: boolean;
  skipped: boolean;
};

export type RitualPlan = {
  id: string;
  createdAt: string;
  title: string;
  phase: PhaseId;
  phaseNote: string;
  intention: string;
  minutes: number;
  /** Kept so the easier controls can rebuild the checklist. */
  input: PlanInput;
  steps: PlanStep[];
  journal: string;
  journalPrompt: string;
};

export const PHASE_META: Record<PhaseId, { label: string; meaning: string; prompt: string }> = {
  new: {
    label: "New Moon",
    meaning:
      "Some people use the new moon to begin something or to make space. It is a suggestion, not a rule.",
    prompt: "What do you want to begin, or make room for?",
  },
  waxing: {
    label: "Waxing Moon",
    meaning:
      "Some people use the waxing moon to build momentum and take one small step. It is a suggestion, not a rule.",
    prompt: "What is one small step you can take this week?",
  },
  full: {
    label: "Full Moon",
    meaning:
      "Some people use the full moon to reflect, celebrate, or notice what feels complete. It is a suggestion, not a rule.",
    prompt: "What feels complete, and what are you thankful for?",
  },
  waning: {
    label: "Waning Moon",
    meaning:
      "Some people use the waning moon to release, simplify, or rest. It is a suggestion, not a rule.",
    prompt: "What are you ready to put down?",
  },
  none: {
    label: "No phase",
    meaning:
      "You chose not to use a moon phase. The plan follows your intention and your time.",
    prompt: "What would help you feel settled about this intention?",
  },
};

export const INTENTION_THEMES = [
  { id: "release", label: "Letting go or making space", short: "letting go", example: "make space for rest" },
  { id: "rest", label: "Rest and self-compassion", short: "rest", example: "rest without guilt" },
  { id: "focus", label: "Focus and study", short: "focus", example: "focus on one thing at a time" },
  { id: "creativity", label: "Creativity", short: "creativity", example: "make something without judging it" },
  { id: "gratitude", label: "Gratitude", short: "gratitude", example: "notice what is already here" },
  { id: "transition", label: "Transition or a new chapter", short: "a new chapter", example: "meet this change with care" },
  { id: "connection", label: "Connection and community", short: "connection", example: "reach out to one person" },
  { id: "protection", label: "Protection as a reflective practice", short: "boundaries", example: "name one boundary I can keep" },
] as const;

export const TIME_CHOICES: TimeChoice[] = [5, 10, 20, 30];

export const DEFAULT_INPUT: PlanInput = {
  phase: "none",
  themeId: "",
  intention: "",
  minutes: 10,
  experience: "new",
  setting: "either",
  supplies: "none",
  flameFree: true,
  movement: "either",
  sensory: "none",
};

export function themeFor(id: string) {
  return INTENTION_THEMES.find((theme) => theme.id === id) ?? null;
}

function newStep(title: string, instruction: string, minutes: number): PlanStep {
  return {
    id: crypto.randomUUID(),
    title,
    instruction,
    minutes,
    done: false,
    skipped: false,
  };
}

/** One quiet sentence that fits the chosen sensory preference. */
function settleLine(input: PlanInput): string {
  if (input.sensory === "lowlight") return "Lower the light, or dim the screen.";
  if (input.sensory === "lowsound") return "Keep the room quiet, with no music if you can.";
  if (input.sensory === "scentfree") return "Keep the air clear: no smoke, incense or scent.";
  return "Let the room be quiet for a moment.";
}

function phaseAction(input: PlanInput, intention: string, hasPaper: boolean): { title: string; instruction: string } {
  const write = hasPaper;
  if (input.phase === "new") {
    return {
      title: "Make one small beginning",
      instruction: write
        ? `Write the first small step for “${intention}”. One step is enough.`
        : `Say the first small step for “${intention}”. One step is enough.`,
    };
  }
  if (input.phase === "waxing") {
    return {
      title: "Take the next small step",
      instruction: `Do one small action now that moves “${intention}” forward. Keep it under three minutes, and keep it yours to do.`,
    };
  }
  if (input.phase === "full") {
    return {
      title: "Notice what is complete",
      instruction:
        "Name three things that feel complete, or three things you are thankful for. Say them slowly.",
    };
  }
  if (input.phase === "waning") {
    return {
      title: "Put one thing down",
      instruction: write
        ? "Write one thing you will stop carrying this week, then set the paper aside."
        : "Name one thing you will stop carrying this week. You do not have to solve it now.",
    };
  }
  return {
    title: "Choose one symbolic act",
    instruction: write
      ? "Choose one small act that marks this moment: a pause, a mark on paper, or one object placed where you can see it."
      : "Choose one small act that marks this moment: a pause, a slow breath, or one object placed where you can see it.",
  };
}

function closeLine(input: PlanInput): string {
  if (input.phase === "waning") {
    return "Choose one way to rest or simplify in the next day. Say thank you, in your own way, and stop.";
  }
  if (input.phase === "full") {
    return "Choose one way to keep this feeling. Say thank you, in your own way, and stop.";
  }
  return "Choose one small, practical action for the next day. Say thank you, in your own way, and stop.";
}

export function buildPlan(input: PlanInput): RitualPlan {
  const theme = themeFor(input.themeId);
  const intention = input.intention.trim() || theme?.example || "notice what I need";
  const phase = PHASE_META[input.phase];
  const hasPaper = input.supplies === "paper" || input.supplies === "own";
  const steps: PlanStep[] = [];

  const posture =
    input.movement === "seated"
      ? "Sit where you are comfortable."
      : "Sit or stand where you are comfortable.";

  steps.push(
    newStep(
      "Arrive and settle",
      `${posture} Take three slow breaths. ${settleLine(input)}`,
      input.minutes >= 20 ? 2 : 1
    )
  );

  steps.push(
    newStep(
      "Name your intention",
      hasPaper
        ? `Write this in one sentence: “${intention}”. Keep it where you can see it.`
        : `Say this once, aloud or in your head: “${intention}”.`,
      2
    )
  );

  if (input.minutes >= 20 && input.phase !== "none") {
    steps.push(
      newStep(
        `Notice the ${phase.label.toLowerCase()}`,
        `${phase.prompt} ${phase.meaning}`,
        input.minutes >= 30 ? 4 : 3
      )
    );
  }

  if (input.minutes >= 10) {
    const action = phaseAction(input, intention, hasPaper);
    steps.push(newStep(action.title, action.instruction, input.minutes >= 30 ? 6 : input.minutes >= 20 ? 4 : 3));
  }

  if (input.minutes >= 30) {
    steps.push(
      newStep(
        "Stay in the quiet",
        "Sit for five minutes without a task. Let the room be still. If your mind wanders, come back to your breath.",
        5
      )
    );
    steps.push(
      newStep(
        "Write one line",
        hasPaper
          ? "Write one sentence about what you noticed. Keep it or throw it away."
          : "Say one sentence about what you noticed, aloud or in your head. Then let it go.",
        5
      )
    );
  } else if (input.minutes >= 20) {
    steps.push(
      newStep("Stay in the quiet", "Sit for four minutes without a task. Let the room be still.", 4)
    );
  }

  if (input.minutes === 5) {
    steps.push(
      newStep(
        "One small step, then close",
        `${phaseAction(input, intention, hasPaper).instruction} ${closeLine(input)}`,
        2
      )
    );
  } else {
    steps.push(newStep("Close", closeLine(input), input.minutes >= 20 ? 3 : 2));
  }

  const title = theme
    ? `A ${input.minutes}-minute ritual for ${theme.short}`
    : `A ${input.minutes}-minute ritual for your intention`;

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    title,
    phase: input.phase,
    phaseNote: phase.meaning,
    intention,
    minutes: input.minutes,
    input,
    steps,
    journal: "",
    journalPrompt: "",
  };
}

/** Rebuilds the steps from a changed input, and keeps the plan identity. */
export function rebuildPlan(plan: RitualPlan, input: PlanInput): RitualPlan {
  const next = buildPlan(input);
  return {
    ...plan,
    title: plan.title === next.title ? plan.title : next.title,
    phase: next.phase,
    phaseNote: next.phaseNote,
    intention: next.intention,
    minutes: next.minutes,
    input,
    steps: next.steps,
  };
}

export function totalMinutes(plan: RitualPlan): number {
  return plan.steps.filter((step) => !step.skipped).reduce((sum, step) => sum + step.minutes, 0);
}

export function doneCount(plan: RitualPlan): number {
  return plan.steps.filter((step) => step.done && !step.skipped).length;
}

/** The plan as plain text, for export and for print. */
export function planToText(plan: RitualPlan): string {
  const lines = [
    "Personal Moon Ritual Planner",
    plan.title,
    `Created: ${new Date(plan.createdAt).toLocaleDateString()}`,
    `Phase: ${PHASE_META[plan.phase].label}`,
    `Intention: ${plan.intention}`,
    `Time: ${totalMinutes(plan)} minutes`,
    "",
    "Moon-phase meanings vary. This plan is a suggestion you can change.",
    "",
    "Steps",
  ];

  plan.steps.forEach((step, index) => {
    lines.push(`${index + 1}. ${step.title} (${step.minutes} min)${step.skipped ? " — skipped" : ""}`);
    lines.push(`   ${step.instruction}`);
  });

  if (plan.journal.trim()) {
    lines.push("", "Journal", plan.journal.trim());
  }

  lines.push("", "Your plan and journal stay in this browser. No account required.");
  return lines.join("\n");
}
