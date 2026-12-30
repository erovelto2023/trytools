/** The sections and prompts of the Grief & Loss Workbook. */
export type GriefSection = {
  id: string;
  title: string;
  intro: string;
  prompts: string[];
};

export const GRIEF_SECTIONS: GriefSection[] = [
  {
    id: "loss",
    title: "About my loss",
    intro: "Start where you are. Write only what you feel ready to write.",
    prompts: [
      "Who or what did you lose? Write as much or as little as you want.",
      "What do you miss most right now?",
    ],
  },
  {
    id: "today",
    title: "What I feel today",
    intro: "Grief can hold many feelings at once. Naming them can help.",
    prompts: [
      "What feelings are here today? Name them, even the mixed ones.",
      "Where do you feel it in your body?",
      "What would be a kind thing to do for yourself today?",
    ],
  },
  {
    id: "memories",
    title: "Memories I want to keep",
    intro: "Small details often matter most. Write them down before they fade.",
    prompts: [
      "Write a memory that still makes you smile.",
      "Share a small detail you never want to forget.",
    ],
  },
  {
    id: "letter",
    title: "A letter to you",
    intro: "Write to the person or thing you lost. Say anything you need to say.",
    prompts: ["Dear you…"],
  },
  {
    id: "words",
    title: "Words I never got to say",
    intro: "Some words need a place to go.",
    prompts: [
      "What do you wish you could tell them now?",
      "What do you wish someone had said to you?",
    ],
  },
  {
    id: "helps",
    title: "Small things that help",
    intro: "Even small care counts. Build a list you can turn to on a hard day.",
    prompts: [
      "List small things that help, even a little: a walk, a song, a warm drink, a call.",
      "What can you say to yourself in a hard moment?",
    ],
  },
  {
    id: "people",
    title: "People I can lean on",
    intro: "You do not have to carry this alone.",
    prompts: [
      "Who can you call or message on a hard day? Add names if you like.",
      "What could you ask them for?",
    ],
  },
  {
    id: "note",
    title: "A note to myself",
    intro: "Write a few kind words to read on a difficult day.",
    prompts: ["Dear me…"],
  },
];

/** Stable key for one prompt's answer. */
export function griefAnswerKey(sectionId: string, index: number): string {
  return `${sectionId}:${index}`;
}
