/**
 * The wedding hub: the new public wedding tools, existing tools that fit a
 * wedding, and the AURA Wedding Planner. Kept in one place so the hub page
 * and the hub list stay in step.
 */

/** The public tools built for weddings. Each one opens without sign-in. */
export const WEDDING_TOOL_SLUGS = [
  "wedding-invitation-maker",
  "wedding-budget-calculator",
  "place-card-maker",
] as const;

export type WeddingToolSlug = (typeof WEDDING_TOOL_SLUGS)[number];

export type WeddingHubSection = {
  id: string;
  title: string;
  intro: string;
  slugs: string[];
};

export const WEDDING_HUB_SECTIONS: WeddingHubSection[] = [
  {
    id: "paper",
    title: "Invitations, place cards and signs",
    intro: "Make the paper pieces guests hold: save-the-dates, invitations, place cards, table numbers, welcome signs, and a QR code for your RSVP link.",
    slugs: ["wedding-invitation-maker", "place-card-maker", "qr-code"],
  },
  {
    id: "money",
    title: "Budget and costs",
    intro: "Get a realistic total first, then shape a savings plan around it.",
    slugs: ["wedding-budget-calculator", "budget-planner"],
  },
  {
    id: "plan",
    title: "Checklist, timeline and layout",
    intro: "Turn the to-do list into dates, and sketch the room before you hire or book.",
    slugs: ["checklist-generator", "project-timeline-generator", "room-layout-planner"],
  },
  {
    id: "words",
    title: "Words for the day",
    intro: "Time your speech, then tidy the wording of vows, invitations and thank-you notes.",
    slugs: ["word-counter", "grammar-checker", "paraphrasing-tool"],
  },
  {
    id: "look",
    title: "Colours, monogram and social",
    intro: "Pick a palette, make a monogram and post a save-the-date to social media.",
    slugs: ["color-palette-generator", "logo-generator", "social-media-image-maker"],
  },
  {
    id: "fun",
    title: "Games for the party",
    intro: "Keep guests busy at the shower, the rehearsal dinner and the reception.",
    slugs: ["trivia-quiz-generator", "would-you-rather-generator", "bingo-board-maker"],
  },
];

/** Every slug linked from the hub, in page order. */
export const WEDDING_HUB_TOOL_SLUGS: string[] = Array.from(
  new Set(WEDDING_HUB_SECTIONS.flatMap((section) => section.slugs))
);
