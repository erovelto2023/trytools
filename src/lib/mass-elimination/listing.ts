import { massMysteryNoun, massThemeInfo, type MassEliminationBook } from "./types";

export type ListingKit = {
  title: string;
  subtitle: string;
  description: string;
  descriptionHtml: string;
  keywords: string[];
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function titleCase(value: string): string {
  return value.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function buildListingKit(book: MassEliminationBook): ListingKit {
  const noun = massMysteryNoun(book.settings.mystery);
  const nounTitle = titleCase(noun);
  const theme = massThemeInfo(book.settings.theme);
  const one = theme.one;
  const many = theme.many;
  const names = book.quality.totals.candidates.toLocaleString("en-US");
  const pages = book.pages.length;
  const chapters = book.chapters.length;
  const clues = book.clues.length;
  const fullNames = book.settings.useSurnames === true;
  const nameClaim = fullNames ? "First names and surnames." : "No last names.";

  const title = book.title.trim() || `The ${nounTitle} Isn't...`;
  const plainSubtitle = book.subtitle.trim();
  // The stock subtitle says nothing, so the kit offers a stronger one.
  const subtitle =
    plainSubtitle && plainSubtitle.toLowerCase() !== "a mass elimination mystery"
      ? plainSubtitle
      : `${names} ${titleCase(many)}. ${clues} Clues. One ${nounTitle}.`;

  const description = [
    `${names} ${many}. ${clues} fair-play questions. One ${noun}.`,
    "",
    `Every ${one} is printed in one continuous ${theme.register} across ${pages} pages and ${chapters} chapters. Read each question and cross off every ${one} that cannot be the ${noun}. Every question is true for the answer, and the full set leaves exactly one ${one} standing.`,
    "",
    "Inside the book:",
    `- ${names} ${many} on ${pages} numbered ${theme.register} pages`,
    `- ${clues} fair-play questions, from easy warm-ups to tougher deductions`,
    "- A challenge page for your three answers before you look",
    "- A complete answer key with the page, the chapter and a rule-out audit",
    "- A worked example so new readers can start at once",
    "",
    `${nameClaim} No guessing. Follow the clues, cross off the ${many}, and find the ${noun}.`,
  ].join("\n");

  const descriptionHtml = [
    `<h2>One ${escapeHtml(noun)}. ${escapeHtml(names)} ${escapeHtml(many)}.</h2>`,
    `<p>${escapeHtml(names)} ${escapeHtml(many)}. ${escapeHtml(String(clues))} fair-play questions. One ${escapeHtml(noun)}.</p>`,
    `<p>Every ${escapeHtml(one)} is printed in one continuous ${escapeHtml(theme.register)} across ${pages} pages and ${chapters} chapters. Read each question and cross off every ${escapeHtml(one)} that cannot be the ${escapeHtml(noun)}. Every question is true for the answer, and the full set leaves exactly one ${escapeHtml(one)} standing.</p>`,
    "<p><b>Inside the book:</b></p>",
    "<ul>",
    `<li>${escapeHtml(names)} ${escapeHtml(many)} on ${pages} numbered ${escapeHtml(theme.register)} pages</li>`,
    `<li>${clues} fair-play questions, from easy warm-ups to tougher deductions</li>`,
    "<li>A challenge page for your three answers before you look</li>",
    "<li>A complete answer key with the page, the chapter and a rule-out audit</li>",
    "<li>A worked example so new readers can start at once</li>",
    "</ul>",
    `<p>${nameClaim} No guessing. Follow the clues, cross off the ${escapeHtml(many)}, and find the ${escapeHtml(noun)}.</p>`,
  ].join("\n");

  const mysteryKeyword =
    noun === "killer" ? "murder mystery puzzle book adults" : `find the ${noun} puzzle book`;

  const keywords = [
    "mass elimination mystery book",
    `find the ${noun} puzzle book`,
    mysteryKeyword,
    "whodunit puzzle book for adults",
    "logic puzzle books for adults",
    "cross off names puzzle book",
    "gift for mystery lovers",
  ]
    .map((keyword) => keyword.slice(0, 50))
    .filter((keyword, index, list) => list.indexOf(keyword) === index)
    .slice(0, 7);

  return { title, subtitle, description, descriptionHtml, keywords };
}

export function listingKitText(kit: ListingKit): string {
  return [
    "AMAZON KDP LISTING KIT",
    "",
    "TITLE",
    kit.title,
    "",
    "SUBTITLE",
    kit.subtitle,
    "",
    "DESCRIPTION",
    kit.description,
    "",
    "DESCRIPTION (HTML)",
    kit.descriptionHtml,
    "",
    "BACKEND KEYWORDS (one per slot)",
    ...kit.keywords.map((keyword, index) => `${index + 1}. ${keyword}`),
    "",
  ].join("\n");
}
