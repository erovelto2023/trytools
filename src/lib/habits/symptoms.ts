/**
 * Symptoms and the eating habits that can play a part in each one. The notes
 * use careful wording ("can", "may") because this is general information,
 * not a diagnosis.
 */
import { habitById, type Habit } from "./habits";

export type SymptomLink = {
  habitId: string;
  /** One sentence on how the habit can play a part. */
  note: string;
};

export type Symptom = {
  id: string;
  label: string;
  links: SymptomLink[];
};

export const SYMPTOMS: Symptom[] = [
  {
    id: "tiredness",
    label: "Tiredness",
    links: [
      { habitId: "too-much-coffee", note: "Coffee late in the day can make it harder to fall asleep." },
      { habitId: "skipping-breakfast", note: "Starting the day without food can leave you low on energy." },
      { habitId: "waking-to-eat", note: "Broken sleep at night can make you feel tired all day." },
      { habitId: "late-heavy-dinner", note: "A big meal close to bedtime can spoil the quality of your sleep." },
      { habitId: "sports-drinks-at-rest", note: "Sweet drinks cause quick sugar rises and dips." },
    ],
  },
  {
    id: "heartburn",
    label: "Heartburn or acid reflux",
    links: [
      { habitId: "late-heavy-dinner", note: "A large meal close to bedtime can push acid up." },
      { habitId: "eating-too-fast", note: "Eating fast can make you swallow air and add pressure." },
      { habitId: "fast-food", note: "Fatty and salty meals can relax the valve at the top of the stomach." },
      { habitId: "big-portions", note: "Large meals stretch the stomach and can push acid up." },
      { habitId: "takeout-most-evenings", note: "Rich takeout meals often have a lot of oil." },
      { habitId: "alcohol-after-work", note: "Alcohol can relax the valve that keeps acid down." },
    ],
  },
  {
    id: "bad-sleep",
    label: "Sleeping badly",
    links: [
      { habitId: "too-much-coffee", note: "Caffeine in the afternoon can still keep you awake at night." },
      { habitId: "alcohol-after-work", note: "Alcohol can wake you in the middle of the night." },
      { habitId: "late-heavy-dinner", note: "A full stomach at bedtime can disturb sleep." },
      { habitId: "late-night-snacking", note: "Eating late can wake the body up again." },
      { habitId: "eating-in-bed", note: "The brain learns to link the bed with food, not sleep." },
      { habitId: "waking-to-eat", note: "Eating at night breaks sleep into pieces." },
    ],
  },
  {
    id: "bloating",
    label: "Feeling bloated",
    links: [
      { habitId: "eating-too-fast", note: "Eating fast means you swallow more air." },
      { habitId: "sugary-drinks", note: "Fizzy sweet drinks bring gas and sugar." },
      { habitId: "constant-snacking", note: "Eating all day gives the gut little time to rest." },
      { habitId: "big-portions", note: "Very large meals can feel heavy and full." },
      { habitId: "no-vegetables", note: "Meals low in fibre can slow the gut down." },
    ],
  },
  {
    id: "constipation",
    label: "Constipation",
    links: [
      { habitId: "no-vegetables", note: "Vegetables and fruit add the fibre that keeps things moving." },
      { habitId: "juice-instead-of-fruit", note: "Juice loses the fibre that whole fruit has." },
      { habitId: "constant-snacking", note: "Snacking all day can push out meals with fibre in them." },
      { habitId: "sugary-drinks", note: "Sweet drinks add calories but no fibre." },
    ],
  },
  {
    id: "headaches",
    label: "Headaches",
    links: [
      { habitId: "skipping-lunch", note: "Long gaps without food can bring on a headache." },
      { habitId: "irregular-meal-times", note: "Random meal times make blood sugar swing." },
      { habitId: "too-much-coffee", note: "Too much caffeine, or missing a usual coffee, can trigger a headache." },
      { habitId: "sugary-drinks", note: "Sugar highs and lows can bring a headache." },
      { habitId: "energy-drinks", note: "Large doses of caffeine and sugar can cause headaches." },
    ],
  },
  {
    id: "sugar-crashes",
    label: "Sugar crashes",
    links: [
      { habitId: "sugary-drinks", note: "Sweet drinks raise blood sugar fast, then it drops." },
      { habitId: "sweets-after-every-meal", note: "A sweet treat after every meal keeps the up-and-down going." },
      { habitId: "skipping-breakfast", note: "Starting the day without food can leave blood sugar low." },
      { habitId: "biscuits-with-every-drink", note: "Biscuits with every cup add quick sugar again and again." },
      { habitId: "energy-drinks", note: "Energy drinks spike sugar and caffeine together." },
    ],
  },
  {
    id: "tooth-decay",
    label: "Tooth decay",
    links: [
      { habitId: "sugary-drinks", note: "Sugar in drinks stays on the teeth." },
      { habitId: "sweets-after-every-meal", note: "Frequent sweets feed the bacteria that cause decay." },
      { habitId: "sweets-as-rewards", note: "Rewarding with sweets makes them a normal part of the day." },
      { habitId: "juice-for-kids", note: "Juice is sweet and is often sipped all day." },
      { habitId: "biscuits-with-every-drink", note: "Sweet biscuits stick to the teeth." },
      { habitId: "constant-snacking", note: "Snacking all day keeps acid on the teeth." },
    ],
  },
  {
    id: "low-mood",
    label: "Low mood",
    links: [
      { habitId: "skipping-breakfast", note: "Going long without food can make you feel low and tired." },
      { habitId: "irregular-meal-times", note: "An irregular food day can make mood swing." },
      { habitId: "eating-when-stressed", note: "Using food for stress can leave you feeling worse." },
      { habitId: "eating-when-bored", note: "Eating from boredom does not fix the mood, and can add guilt." },
      { habitId: "too-much-coffee", note: "A lot of caffeine can add worry and poor sleep." },
      { habitId: "alcohol-after-work", note: "Alcohol can make mood lower the next day." },
    ],
  },
  {
    id: "weight-gain",
    label: "Weight gain",
    links: [
      { habitId: "sugary-drinks", note: "Sweet drinks add a lot of sugar without filling you up." },
      { habitId: "fast-food", note: "Fast food is high in salt, fat and sugar." },
      { habitId: "big-portions", note: "Big plates teach the brain that a big meal is normal." },
      { habitId: "constant-snacking", note: "Many small snacks add up to a big extra meal." },
      { habitId: "takeout-most-evenings", note: "Restaurant food often has more oil and sugar." },
      { habitId: "eating-in-front-of-the-tv", note: "You stop noticing the food and keep eating." },
    ],
  },
];

export function symptomById(id: string): Symptom | undefined {
  return SYMPTOMS.find((symptom) => symptom.id === id);
}

/** The habits linked to a symptom, with their note. Unknown ids are skipped. */
export function symptomHabits(symptomId: string): { habit: Habit; note: string }[] {
  const symptom = symptomById(symptomId);
  if (!symptom) return [];
  const rows: { habit: Habit; note: string }[] = [];
  for (const link of symptom.links) {
    const habit = habitById(link.habitId);
    if (habit) rows.push({ habit, note: link.note });
  }
  return rows;
}

/** A plain-text copy of the symptom result. */
export function symptomSummary(symptomId: string): string {
  const symptom = symptomById(symptomId);
  if (!symptom) return "";
  const lines = [`Can bad eating habits play a part in "${symptom.label}"?`, ""];
  for (const { habit, note } of symptomHabits(symptomId)) {
    lines.push(`- ${habit.title}: ${note} Fix: ${habit.fix}`);
  }
  lines.push("", "General information only. Not a medical diagnosis. See a doctor if a symptom is new, strong or lasts.");
  return lines.join("\n");
}
