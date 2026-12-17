/**
 * Data and pure helpers for the three audience checklists: kids, pregnancy
 * and athletes. Each helper returns plain text the user can copy.
 */

import { habitsByGroup } from "./habits";

/* ---------------------------------------------------------------- Kids -- */

export type Level = "no" | "sometimes" | "often";
export const LEVEL_VALUE: Record<Level, number> = { no: 0, sometimes: 1, often: 2 };
export const LEVEL_OPTIONS: { value: Level; label: string }[] = [
  { value: "often", label: "Yes, often" },
  { value: "sometimes", label: "Sometimes" },
  { value: "no", label: "No" },
];

export type AgeGroupId = "toddler" | "preschool" | "school" | "teen";

export const AGE_GROUPS: { id: AgeGroupId; label: string; note: string }[] = [
  {
    id: "toddler",
    label: "Toddler (1–3 years)",
    note: "Toddlers learn by watching you. Small portions, water and regular meals go a long way.",
  },
  {
    id: "preschool",
    label: "Preschool (3–5 years)",
    note: "Preschoolers often say no to food. Offer the food again later, without pressure.",
  },
  {
    id: "school",
    label: "School age (6–12 years)",
    note: "School-age children do well with regular meals, simple rules and no screens at the table.",
  },
  {
    id: "teen",
    label: "Teen (13–18 years)",
    note: "Teens may be very hungry after school. Keep easy snacks and regular meals in the house.",
  },
];

export type KidConcern = {
  id: string;
  text: string;
  tip: string;
  /** An extra line shown when the answer is "Yes, often". */
  often: string;
};

export const KID_CONCERNS: KidConcern[] = [
  {
    id: "juice",
    text: "Fills up on juice or sweet drinks",
    tip: "Offer water or milk between meals. Keep juice small and rare, and serve it with a meal.",
    often: "Sweet drinks are an easy place to start. Make water the normal drink at home.",
  },
  {
    id: "plate",
    text: "Must finish the plate",
    tip: "Give small portions and let your child stop when full. Offer the food again later if needed.",
    often: "Try not to bribe or pressure at the table. Trust your child to know when they are full.",
  },
  {
    id: "reward",
    text: "Gets sweets as a reward or bribe",
    tip: "Reward with play, time or a sticker. Keep sweets as a normal food, not a prize.",
    often: "Sweets used as a reward feel more special. Try stickers or extra playtime instead.",
  },
  {
    id: "breakfast",
    text: "Skips breakfast",
    tip: "Keep breakfast small and easy: yogurt and fruit, oats or toast.",
    often: "A breakfast they can help pick often helps. Keep it simple and quick.",
  },
  {
    id: "snack",
    text: "Snacks all day",
    tip: "Set snack times and leave a gap before meals. Offer water first.",
    often: "Planned snacks at set times make meals easier. Keep one snack drawer or box.",
  },
  {
    id: "screen",
    text: "Eats in front of a screen",
    tip: "Eat at the table with the screen off. Even a short screen-free meal helps.",
    often: "Children eat more when they watch a screen. Make the table a screen-free zone.",
  },
  {
    id: "fast",
    text: "Eats very fast",
    tip: "Eat together when you can. Put forks down between bites and keep the TV off.",
    often: "Slow meals take practice. Try a family rule: no one leaves the table first.",
  },
  {
    id: "veg",
    text: "Eats very few vegetables",
    tip: "Offer one vegetable at each meal, without pressure. Try raw, frozen or with a dip.",
    often: "Keep offering new vegetables, even if they say no. It can take many tries.",
  },
  {
    id: "fastfood",
    text: "Fast food most days",
    tip: "Set a limit, such as once a week. Cook one simple meal at home together.",
    often: "Fast food most days is a lot of salt, fat and sugar. Pick one easy home meal to start.",
  },
  {
    id: "late",
    text: "A heavy dinner late at night",
    tip: "Try to eat dinner at least two hours before bed. Keep late food small.",
    often: "A late big meal can spoil sleep. Move dinner a little earlier when you can.",
  },
];

export type KidResult = {
  flagged: { concern: KidConcern; level: Level }[];
  frequent: number;
  summary: string;
  text: string;
};

export function kidResult(group: AgeGroupId, answers: Record<string, Level>): KidResult {
  const flagged = KID_CONCERNS.filter((concern) => {
    const level = answers[concern.id] ?? "no";
    return level === "often" || level === "sometimes";
  }).map((concern) => ({ concern, level: answers[concern.id] ?? "no" }));
  const frequent = flagged.filter((item) => item.level === "often").length;
  const age = AGE_GROUPS.find((item) => item.id === group) ?? AGE_GROUPS[0];

  let summary = "No concerns flagged. Keep going with the good habits.";
  if (flagged.length > 0 && frequent >= 2) {
    summary = "There are a few habits to watch. Pick one small change to try this week.";
  } else if (flagged.length > 0) {
    summary = "A few habits are worth watching. Pick one small change to try this week.";
  }

  const lines = [
    "Kids' Eating Habits Checklist",
    age.label,
    summary,
    "",
    ...flagged.flatMap((item) => {
      const line = `- ${item.concern.text}: ${item.concern.tip}`;
      return item.level === "often" ? [line, `  ${item.concern.often}`] : [line];
    }),
    "",
    "This checklist gives general information for parents, not medical advice. Talk to your pediatrician if you are worried about your child's eating, growth or weight.",
  ];

  return { flagged, frequent, summary, text: lines.join("\n") };
}

/* ----------------------------------------------------------- Pregnancy -- */

export type PregnancyTrimester = "1" | "2" | "3";

export const PREGNANCY_STAGES: { id: PregnancyTrimester; label: string; note: string }[] = [
  {
    id: "1",
    label: "Trimester 1",
    note: "In the first trimester, many women feel sick or tired. Small meals and rest help.",
  },
  {
    id: "2",
    label: "Trimester 2",
    note: "In the second trimester, appetite often grows. Fill your plate with vegetables, protein and whole grains.",
  },
  {
    id: "3",
    label: "Trimester 3",
    note: "In the third trimester, a big meal can feel too full. Try small meals more often.",
  },
];

export type PregnancyItem = {
  id: string;
  text: string;
  tip: string;
  /** Show a stronger nudge to speak to a midwife or doctor. */
  caution?: boolean;
};

function pregnancyFix(id: string, fallback: string): string {
  return habitsByGroup("pregnancy").find((habit) => habit.id === id)?.fix ?? fallback;
}

export const PREGNANCY_ITEMS: PregnancyItem[] = [
  {
    id: "skip-meals",
    text: "I skip meals",
    tip: pregnancyFix("skipping-meals-pregnancy", "Eat a few small meals through the day."),
  },
  {
    id: "long-gaps",
    text: "I go hours without food",
    tip: "Keep a simple snack with you, such as nuts, fruit or oatcakes, so you do not go too long without food.",
  },
  {
    id: "sugar-cravings",
    text: "I give in to every sugary craving",
    tip: pregnancyFix("sugary-cravings-pregnancy", "Pair a sweet treat with a meal."),
  },
  {
    id: "caffeine",
    text: "I drink more than one or two small coffees a day",
    tip: pregnancyFix("too-much-caffeine-pregnancy", "Keep to about one or two small coffees a day."),
  },
  {
    id: "extra-food",
    text: "I am not sure how much extra food I need",
    tip: pregnancyFix("eating-for-two", "Eat well rather than eating more."),
  },
  {
    id: "sick",
    text: "I feel sick and eat very little",
    tip: "Try small meals and snacks through the day, such as dry toast or ginger tea.",
    caution: true,
  },
  {
    id: "late-dinner",
    text: "I eat a heavy dinner late at night",
    tip: "Eat dinner at least two hours before bed. A smaller dinner or soup can help.",
  },
  {
    id: "takeout",
    text: "I eat takeout most days",
    tip: "Cook two nights a week, even a simple meal. Add a vegetable to takeout meals.",
  },
  {
    id: "vegetables",
    text: "I have few vegetables with meals",
    tip: "Add one vegetable to every main meal. Frozen, canned or raw all count.",
  },
  {
    id: "tired",
    text: "I often feel dizzy or very tired",
    tip: "Tiredness and dizziness can have many causes in pregnancy. Tell your midwife or doctor about them.",
    caution: true,
  },
];

export type PregnancyResult = {
  items: PregnancyItem[];
  summary: string;
  text: string;
};

export function pregnancyResult(trimester: PregnancyTrimester, checkedIds: string[]): PregnancyResult {
  const stage = PREGNANCY_STAGES.find((item) => item.id === trimester) ?? PREGNANCY_STAGES[0];
  const checked = new Set(checkedIds);
  const items = PREGNANCY_ITEMS.filter((item) => checked.has(item.id));
  const summary =
    items.length === 0
      ? "Nothing ticked. Your eating habits look steady. Keep it up."
      : `${items.length} ${items.length === 1 ? "habit" : "habits"} to look at. Pick one tip to try this week.`;

  const lines = [
    "Pregnancy Eating Habits Checker",
    stage.label,
    stage.note,
    summary,
    "",
    ...items.map((item) => `- ${item.text}: ${item.tip}`),
    ...(items.some((item) => item.caution)
      ? ["", "If you cannot keep food or drink down, contact your doctor or midwife."]
      : []),
    "",
    "This tool gives general information only, not medical advice. Always talk to your midwife or doctor about what is right for you.",
  ];

  return { items, summary, text: lines.join("\n") };
}

/* ------------------------------------------------------------ Athletes -- */

export type AthleteGoal = "energy" | "muscle" | "fat" | "recovery";
export type SessionTime = "morning" | "afternoon" | "evening";

export const ATHLETE_GOALS: { value: AthleteGoal; label: string; tip: string }[] = [
  {
    value: "energy",
    label: "More energy",
    tip: "Eat regular meals and add a small carb snack before training to keep your energy steady.",
  },
  {
    value: "muscle",
    label: "Build muscle",
    tip: "Eat protein at each meal and again after training to help your muscles repair.",
  },
  {
    value: "fat",
    label: "Lose fat safely",
    tip: "Do not cut meals to lose fat. Eat a balanced plate and let training do the work. Talk to a dietitian if you want a strict plan.",
  },
  {
    value: "recovery",
    label: "Better recovery",
    tip: "Eat within an hour or two after training, and drink water. Sleep is part of recovery too.",
  },
];

export const SESSION_TIMES: { value: SessionTime; label: string; note: string }[] = [
  {
    value: "morning",
    label: "Morning",
    note: "A morning session is close to breakfast. Keep the snack before it small, such as a banana.",
  },
  {
    value: "afternoon",
    label: "Afternoon",
    note: "Eat lunch a few hours before an afternoon session, and add a small snack an hour before.",
  },
  {
    value: "evening",
    label: "Evening",
    note: "If you train in the evening, keep the snack before it light and eat a proper meal after.",
  },
];

export type AthleteHabit = { id: string; text: string; tip: string };

function sportFix(id: string, fallback: string): string {
  return habitsByGroup("sport").find((habit) => habit.id === id)?.fix ?? fallback;
}

export const ATHLETE_HABITS: AthleteHabit[] = [
  {
    id: "training-empty",
    text: "I train without eating anything before",
    tip: sportFix("training-empty", "Eat a small snack with carbs before training."),
  },
  {
    id: "no-post-food",
    text: "I forget to eat after training",
    tip: sportFix("skipping-post-workout", "Eat within an hour or two after training."),
  },
  {
    id: "sports-drinks",
    text: "I drink sports drinks when I am not training",
    tip: sportFix("sports-drinks-at-rest", "Use water for normal days."),
  },
  {
    id: "rest-day-meals",
    text: "I skip meals on rest days",
    tip: "Eat regular meals on rest days too. Your body repairs and refills between sessions.",
  },
  {
    id: "water",
    text: "I do not drink enough water",
    tip: "Keep a water bottle with you and drink through the day, and more on training days.",
  },
  {
    id: "protein",
    text: "I eat very little protein",
    tip: "Add a protein food to each meal, such as eggs, yogurt, beans, fish or chicken.",
  },
  {
    id: "fast-food",
    text: "I eat a lot of fast food",
    tip: "Set a limit, such as once a week. Cook extra and freeze meals for busy days.",
  },
  {
    id: "late-bed",
    text: "I go to bed very late",
    tip: "Go to bed at a regular time. Poor sleep makes training harder and hunger stronger.",
  },
];

export const BEFORE_SNACKS = ["Banana", "Toast with honey", "Yogurt"];
export const AFTER_SNACKS = ["Chocolate milk", "Egg sandwich", "Rice and chicken"];

export function trainingNote(days: number): string {
  if (days <= 1) {
    return "With 0 or 1 training day a week, rest-day meals matter most. Keep regular meal times.";
  }
  if (days <= 4) {
    return "With 2 to 4 training days a week, a small snack before and a meal after each session is enough for most people.";
  }
  return "With 5 or more training days a week, fuelling matters a lot. Plan snacks and meals around each session.";
}

export type AthleteResult = {
  items: AthleteHabit[];
  goalTip: string;
  sessionNote: string;
  dayNote: string;
  before: string[];
  after: string[];
  text: string;
};

export function athleteResult(
  days: number,
  goal: AthleteGoal,
  time: SessionTime,
  checkedIds: string[]
): AthleteResult {
  const checked = new Set(checkedIds);
  const items = ATHLETE_HABITS.filter((item) => checked.has(item.id));
  const goalTip = (ATHLETE_GOALS.find((item) => item.value === goal) ?? ATHLETE_GOALS[0]).tip;
  const sessionNote = (SESSION_TIMES.find((item) => item.value === time) ?? SESSION_TIMES[0]).note;
  const dayNote = trainingNote(days);

  const lines = [
    "Athletes' Eating Habits Check",
    `Training days a week: ${days}`,
    `Goal: ${(ATHLETE_GOALS.find((item) => item.value === goal) ?? ATHLETE_GOALS[0]).label}`,
    "",
    items.length > 0 ? "Habits to work on:" : "No habits ticked. Keep up the good routine.",
    ...items.map((item) => `- ${item.text}: ${item.tip}`),
    "",
    `Goal tip: ${goalTip}`,
    `Session timing: ${sessionNote}`,
    dayNote,
    "",
    `Before training: ${BEFORE_SNACKS.join(", ")}.`,
    `After training: ${AFTER_SNACKS.join(", ")}.`,
    "",
    "This tool gives general information only, not medical advice. Talk to a doctor or sports dietitian for a plan that fits you.",
  ];

  return {
    items,
    goalTip,
    sessionNote,
    dayNote,
    before: BEFORE_SNACKS,
    after: AFTER_SNACKS,
    text: lines.join("\n"),
  };
}
