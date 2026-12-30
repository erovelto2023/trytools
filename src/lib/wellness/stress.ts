/** Questions and result bands for the Stress & Burnout Check-in. */
export type StressQuestion = { id: string; text: string };

export const STRESS_QUESTIONS: StressQuestion[] = [
  { id: "drained", text: "I feel tired or drained even after I rest." },
  { id: "switch-off", text: "I find it hard to switch off from work or worries." },
  { id: "patience", text: "I lose my patience more than I want to." },
  { id: "sleep", text: "I sleep badly or wake up still tired." },
  { id: "focus", text: "I find it hard to focus on simple tasks." },
  { id: "detached", text: "I feel negative or distant about my work or daily duties." },
  { id: "body", text: "I get headaches, tense shoulders or an upset stomach." },
  { id: "enough", text: "I feel I am not doing enough, however hard I try." },
  { id: "enjoy", text: "I have stopped doing things I usually enjoy." },
];

export const STRESS_OPTIONS = [
  { value: 0, label: "Not at all" },
  { value: 1, label: "Some days" },
  { value: 2, label: "Often" },
  { value: 3, label: "Almost every day" },
];

export const STRESS_MAX = STRESS_QUESTIONS.length * 3;

export type StressBand = {
  id: string;
  label: string;
  min: number;
  max: number;
  summary: string;
  steps: string[];
};

export const STRESS_BANDS: StressBand[] = [
  {
    id: "low",
    label: "Low",
    min: 0,
    max: 8,
    summary:
      "Your answers show little strain right now. Keep doing the small things that help you stay steady.",
    steps: [
      "Keep your sleep and meal times steady.",
      "Make time for one thing you enjoy.",
      "Check in again in a few weeks.",
    ],
  },
  {
    id: "moderate",
    label: "Moderate",
    min: 9,
    max: 15,
    summary:
      "You are carrying some strain. A little rest and a few small changes can help.",
    steps: [
      "Pick one thing to take off your plate this week.",
      "Protect one quiet block each day.",
      "Take a short walk or do five slow breaths.",
      "Share how you feel with someone you trust.",
    ],
  },
  {
    id: "high",
    label: "High",
    min: 16,
    max: 21,
    summary:
      "Your answers show a lot of strain. It is a good time to slow down and ask for support.",
    steps: [
      "Cut back on extra tasks for a week where you can.",
      "Tell a friend, family member or doctor how you feel.",
      "Keep a steady sleep routine.",
      "Try the 5-4-3-2-1 grounding reset when stress rises.",
    ],
  },
  {
    id: "very-high",
    label: "Very high",
    min: 22,
    max: 27,
    summary:
      "You are carrying a heavy load. Please talk to a doctor, counselor or someone you trust.",
    steps: [
      "Talk to a doctor or counselor soon.",
      "Tell someone you trust how you feel.",
      "Pause extra tasks where you can.",
      "If you feel unsafe or in crisis, contact your local emergency services or a crisis line right away.",
    ],
  },
];

export function stressBand(score: number): StressBand {
  return STRESS_BANDS.find((band) => score >= band.min && score <= band.max) ?? STRESS_BANDS[0];
}
