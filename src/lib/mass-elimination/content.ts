export type HowToWords = { register: string; one: string; many: string };

export function howToSteps(noun: string, useSurnames = false, words?: HowToWords): string[] {
  const one = words?.one ?? "name";
  const many = words?.many ?? "names";
  const register = words?.register ?? "name register";
  return [
    `The ${register} is one continuous run of ${many}, arranged in virtual pages and chapters. The page number at the top and the foot of each page is the page number used by the questions.`,
    `Every question is true for the ${noun}. Read a question, then cross off every ${one} that fails it. A ${one} only stays in the running if it passes every question so far.`,
    `Page clues refer to the printed page number of a ${one}. Facing pages are paired as 1 and 2, 3 and 4, 5 and 6, and so on.`,
    useSurnames
      ? "Each printed entry is a first name with a surname. Every question tests the first name only, so ignore the surname when you cross off."
      : "Every printed entry is a single first name. A question about a name means that printed first name.",
    `Keep going until one ${one} remains. Write that ${one} in the answer box, then check the answer key at the back of the book.`,
  ];
}

/**
 * Splits a clue into a bold lead and the rest, so the printed list reads like a
 * designed clue page: a short strong phrase, then the detail in normal type.
 * The preview and the PDF both call this, so they cannot drift.
 */
export function clueLead(text: string): { lead: string; rest: string } {
  const trimmed = text.trim();
  // A colon gives a natural bold heading, like "Two things have been said:".
  const colon = trimmed.indexOf(": ");
  if (colon > 0 && colon <= 60) {
    return { lead: trimmed.slice(0, colon + 1), rest: trimmed.slice(colon + 1).trim() };
  }
  // Otherwise bold only a short first sentence, never half of one.
  const sentence = trimmed.match(/^(.{1,65}?[.!?])\s+(?=\S)/);
  if (sentence) {
    return { lead: sentence[1], rest: trimmed.slice(sentence[1].length).trim() };
  }
  return { lead: "", rest: trimmed };
}

export const WORKED_EXAMPLE = {
  caption: "SAMPLE REGISTER - PAGE 1",
  note: "Eight names. One page. One answer.",
  intro: "Here is a tiny register. Read each question and cross off every name that fails it.",
  names: ["ADA", "BEN", "CARA", "DEV", "ELI", "FAY", "GUS", "HAL"],
  steps: [
    ["1. The name has three letters.", "CARA is crossed off."],
    ["2. The name contains the letter E.", "ADA, FAY, GUS and HAL are crossed off."],
    ["3. The name ends in N.", "BEN is the only name left."],
  ] as [string, string][],
  answer: "The answer is BEN.",
  closing:
    "Your book uses whole pages of names and the same kind of questions. Cross off as you go, and keep every name that still passes every question.",
};
