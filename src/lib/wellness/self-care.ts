/** The five areas and starter ideas for the Self-Care Plan Builder. */
export type SelfCareArea = {
  id: string;
  title: string;
  intro: string;
  ideas: string[];
};

export const SELF_CARE_AREAS: SelfCareArea[] = [
  {
    id: "body",
    title: "Calm my body",
    intro: "Small things that help your body settle.",
    ideas: [
      "Drink a glass of water",
      "Step outside for 5 minutes",
      "Stretch or roll my shoulders",
      "Take 5 slow breaths",
      "Go to bed 30 minutes earlier",
    ],
  },
  {
    id: "mind",
    title: "Clear my mind",
    intro: "Ways to slow racing thoughts.",
    ideas: [
      "Write down three things on my mind",
      "Take a break from my phone",
      "Tidy one small space",
      "Say no to one extra task",
      "Make a short list for today",
    ],
  },
  {
    id: "mood",
    title: "Lift my mood",
    intro: "Things that bring a little joy or comfort.",
    ideas: [
      "Listen to a favourite song",
      "Make a warm drink",
      "Read for 10 minutes",
      "Do one small thing I enjoy",
      "Watch something funny",
    ],
  },
  {
    id: "people",
    title: "Connect with people",
    intro: "Reaching out is part of caring for yourself.",
    ideas: [
      "Message a friend",
      "Call someone I trust",
      "Ask for help with one task",
      "Plan a simple walk with someone",
      "Share how I feel with one person",
    ],
  },
  {
    id: "energy",
    title: "Protect my energy",
    intro: "Small limits that keep you steady.",
    ideas: [
      "Set a time to stop work",
      "Put my phone away for an hour",
      "Skip one thing that drains me",
      "Take my full lunch break",
      "Ask for more time before I say yes",
    ],
  },
];
