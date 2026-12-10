import { hashSeed, randomFor } from "../deduction/random";
import { entryLabel, massMysteryNoun } from "./types";
import type { MassBookDesign, MassChapter, MassEliminationBook } from "./types";

export type CaseDetails = {
  victim: string;
  detective: string;
  witnesses: string[];
  place: string;
  date: string;
  caseNumber: string;
};

const CASE_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const CASE_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Fixed by seed, so the case file never changes when the PDF or the preview is rebuilt. */
export function caseDetails(book: MassEliminationBook): CaseDetails {
  const random = randomFor(hashSeed(`${book.settings.seed}:${book.answerId}:case-file`));
  const picked: string[] = [];
  const used = new Set([book.answerName.toUpperCase()]);
  let guard = 0;
  while (picked.length < 5 && guard < 4000) {
    const candidate = book.candidates[Math.floor(random() * book.candidates.length)];
    guard += 1;
    if (!candidate) continue;
    const key = candidate.name.toUpperCase();
    if (used.has(key)) continue;
    used.add(key);
    picked.push(entryLabel(candidate));
  }
  while (picked.length < 5) picked.push("Unnamed Witness");
  const place = book.chapters.find((chapter) => chapter.hasPlace)?.place ?? "the house";
  const monthIndex = Math.floor(random() * CASE_MONTHS.length);
  const dayOfMonth = 1 + Math.floor(random() * 28);
  const day = CASE_DAYS[(new Date(Date.UTC(2026, monthIndex, dayOfMonth)).getUTCDay() + 6) % 7];
  const hour = 6 + Math.floor(random() * 16);
  const minute = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55][Math.floor(random() * 12)];
  return {
    victim: picked[0],
    detective: picked[1],
    witnesses: picked.slice(2),
    place,
    date: `${day} ${dayOfMonth} ${CASE_MONTHS[monthIndex]}, ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    caseNumber: `TT-${1000 + Math.floor(random() * 8999)}`,
  };
}

/** Fill the case file placeholders with the same values the facts table prints. */
export function fillCaseText(book: MassEliminationBook, text: string): string {
  const details = caseDetails(book);
  return text
    .replace(/\{victim\}/g, details.victim)
    .replace(/\{place\}/g, details.place)
    .replace(/\{date\}/g, details.date)
    .replace(/\{noun\}/g, massMysteryNoun(book.settings.mystery));
}

/**
 * One setting decides every chapter opener: a scene prints only when a full
 * page of names still fits at a readable size beside the other page blocks.
 * The rule ignores the page's own names and title, so all chapters agree.
 */
export function storyScenesFit(book: MassEliminationBook, design: MassBookDesign): boolean {
  const isKdp = design.printPreset === "kdp-6x9";
  const contentW = isKdp ? 6 - 0.5 - 0.625 : 8.5 - 0.72 * 2;
  const contentH = isKdp ? 9 - 0.75 * 2 : 11 - 0.72 * 2;
  const variation = Math.max(0, Math.min(40, Number(book.settings.pageSizeVariation) || 0));
  const maxNames = Math.min(360, Math.round(book.settings.namesPerPage * (1 + variation / 100)));
  const factor = design.bodyFont === "typewriter" ? 0.6 : design.bodyFont === "sans" ? 0.52 : 0.47;
  const charsPerLine = Math.max(4, Math.floor((contentW * 72) / (6.5 * factor)));
  const lines = Math.ceil((maxNames * 8) / charsPerLine);
  const namesHeight = (lines * 6.5 * 1.57) / 72;
  // Title, story, page label and the largest note panel the page keeps.
  const reserved = 1.3 + 0.75 + 0.52 + 1.6;
  return namesHeight <= contentH - reserved;
}

export type CastCard = { name: string; role: string; bio: string };

/** The cast cards print on paper and on screen, so both read this one list. */
export function castCards(book: MassEliminationBook): CastCard[] {
  const details = caseDetails(book);
  return [
    {
      name: details.detective,
      role: "Lead investigator",
      bio: "Wrote down every name, and checked each page twice before the light failed. Keeps a second copy of the register in a coat pocket.",
    },
    {
      name: details.witnesses[0],
      role: "Booked the room next door",
      bio: "Booked the room next door. Heard the lift stop at midnight, and a door close on the floor above.",
    },
    {
      name: details.witnesses[1],
      role: "Heard the argument",
      bio: "Heard the argument just after midnight, and wrote down two names. Says one of them was not on the guest list.",
    },
    {
      name: details.witnesses[2],
      role: "Found the door open",
      bio: "Found the door open at dawn, and called the detective before anyone else. Will not say what was left on the bed.",
    },
  ];
}

export function chapterStory(
  chapter: MassChapter,
  book: MassEliminationBook,
  details: CaseDetails
): string {
  const noun = massMysteryNoun(book.settings.mystery);
  const place = chapter.place ?? details.place;
  const beats = [
    `${details.detective} reads the ${place} list twice. Page ${chapter.pageStart} holds more names than the last count, and nobody will admit to adding one.`,
    `By the time ${chapter.title} begins on page ${chapter.pageStart}, ${details.detective} has three statements that do not agree.`,
    `${details.witnesses[0]} saw the lights go out. ${details.detective} writes down every name that follows, and the ${noun} is already on the list.`,
    `The ${place} house keeps its secrets badly. On page ${chapter.pageStart}, ${details.witnesses[1]} is still talking, and the ${noun} is still listening.`,
    `${details.detective} turns to page ${chapter.pageStart}. The names run on without a break, and one of them is the ${noun}.`,
  ];
  return beats[(chapter.number - 1) % beats.length];
}
