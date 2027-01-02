import { tools } from "./tools";
import type { GlossaryTermDoc } from "./glossary-models";
import type { PostRecord } from "./blog";
import type { PublicDeal } from "./affiliates";

/* Find the TryTools tools, deals and posts that fit a glossary keyword.
   A term can list its own picks: toolSlugs and dealSlugs. Picked items are the allowlist for
   that list: when a term has picks, only the picked items show. When it has no picks, tools
   and deals use strict rules: a match needs the term words in the name, not just one common
   word from the description. When there is no good match, the list stays empty. */

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was", "were", "how",
  "what", "why", "when", "who", "into", "not", "but", "can", "all", "any", "our", "out", "use",
  "using", "used", "make", "makes", "making", "get", "gets", "more", "most", "new", "one", "two",
  "way", "ways", "per", "via", "its", "their", "they", "them", "has", "have", "had", "will", "just",
  "also", "than", "then", "about", "over", "under", "after", "before", "between", "through",
  "without", "free", "best", "top", "good", "great", "simple", "easy", "quick", "online",
  "digital", "business", "businesses", "tool", "tools", "software", "platform", "platforms",
  "service", "services", "company", "companies", "system", "systems", "guide", "help",
  "tips", "idea", "ideas", "world", "work", "works", "working", "time", "day", "days", "people",
  "person", "number", "numbers", "less", "like", "need", "needs", "want", "wants", "take", "takes",
]);

type MatchItem<T> = { item: T; strong: string; weak: string };
type Profile = { phrase: string; phrases: string[]; core: string[]; extra: string[]; acronyms: Set<string> };

function wordsOf(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !STOP.has(word));
}

/* Simple plural check, so "course" and "courses" match. */
function hasWord(set: Set<string>, token: string): boolean {
  if (set.has(token)) return true;
  if (set.has(`${token}s`)) return true;
  if (token.endsWith("ies") && set.has(`${token.slice(0, -3)}y`)) return true;
  if (token.endsWith("es") && set.has(token.slice(0, -2))) return true;
  if (token.endsWith("s") && set.has(token.slice(0, -1))) return true;
  return false;
}

function termProfile(term: Partial<GlossaryTermDoc>): Profile {
  const full = String(term.term || "").toLowerCase().trim();
  const phrase = full.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const phrases = [
    phrase,
    ...(term.synonyms || []),
    ...(term.keywordPhrases || []),
    ...(term.keywords || []),
  ]
    .map((value) => String(value || "").toLowerCase().trim())
    .filter((value) => value.length >= 4);
  /* Short words written in capitals in the term, such as SEO, CRO or SaaS, are strong signals. */
  const acronyms = new Set(
    String(term.term || "")
      .split(/[^A-Za-z0-9]+/)
      .filter((word) => word.length >= 2 && word.length <= 5 && word === word.toUpperCase() && /[A-Z]/.test(word))
      .map((word) => word.toLowerCase())
  );
  const core = [...new Set(wordsOf(full))];
  const extra = [
    ...new Set([
      ...(term.keywords || []).flatMap((value) => wordsOf(String(value))),
      ...(term.synonyms || []).flatMap((value) => wordsOf(String(value))),
      ...(term.keywordPhrases || []).flatMap((value) => wordsOf(String(value))),
    ]),
  ].filter((token) => !core.includes(token));
  return { phrase, phrases: [...new Set(phrases)], core, extra, acronyms };
}

function rank<T>(profile: Profile, items: MatchItem<T>[], limit: number, strict = false): T[] {
  const allTokens = [...profile.core, ...profile.extra];
  if (items.length === 0 || allTokens.length === 0) return [];
  const total = items.length;
  const strongSets = items.map((entry) => new Set(wordsOf(entry.strong)));
  const weakSets = items.map((entry) => new Set(wordsOf(entry.weak)));
  const strongTexts = items.map((entry) => entry.strong.toLowerCase());
  const weakTexts = items.map((entry) => entry.weak.toLowerCase());

  /* Skip words that are too common in the list. They match everything and add noise. */
  const maxDf = Math.max(8, Math.round(total * 0.3));
  const weights = new Map<string, number>();
  const rareLimit = Math.max(3, Math.round(total * 0.03));
  const rareTokens = new Set<string>();
  for (const token of allTokens) {
    let df = 0;
    for (let i = 0; i < total; i += 1) {
      if (hasWord(strongSets[i], token) || hasWord(weakSets[i], token)) df += 1;
    }
    if (df === 0 || df > maxDf) continue;
    weights.set(token, Math.log(1 + total / df) + 1);
    if (df <= rareLimit) rareTokens.add(token);
  }

  const phrases = profile.phrases.filter((value) => value.length >= 4 || value === profile.phrase);
  const scored: { item: T; score: number; index: number }[] = [];
  items.forEach((entry, index) => {
    let score = 0;
    let strongPhrase = false;
    let weakPhrase = false;
    for (const candidate of phrases) {
      if (strongTexts[index].includes(candidate)) {
        score += 8;
        strongPhrase = true;
      } else if (weakTexts[index].includes(candidate)) {
        score += 4;
        weakPhrase = true;
      }
    }
    let coreHit = false;
    let coreGoodHit = false;
    let strongTokens = 0;
    for (const [token, weight] of weights) {
      if (hasWord(strongSets[index], token)) {
        score += weight;
        strongTokens += 1;
        if (profile.core.includes(token)) {
          coreHit = true;
          if (profile.acronyms.has(token) || rareTokens.has(token) || token.length >= 8) coreGoodHit = true;
        }
      } else if (hasWord(weakSets[index], token)) {
        score += weight * 0.35;
      }
    }
    const longPhrase = profile.phrase.length >= 8;
    /* Posts can match on one good word. */
    const accepted = strict
      ? strongPhrase ||
        coreGoodHit ||
        (strongTokens >= 2 && score >= 5) ||
        (longPhrase && weakPhrase && score >= 4)
      : strongPhrase ||
        coreHit ||
        strongTokens >= 2 ||
        (strongTokens >= 1 && score >= 4) ||
        (longPhrase && weakPhrase && score >= 4);
    if (!accepted) return;
    scored.push({ item: entry.item, score, index });
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, limit).map((row) => row.item);
}

/* ---------- Strict matching for tools and deals ---------- */

type StrictProfile = {
  /* Two or more words, from the term, its keywords, synonyms and search phrases. */
  phrases: string[];
  /* The words of the term itself, without the part in brackets. */
  core: string[];
  /* Short capital words from the term, such as SEO or CRO. */
  acronyms: string[];
};

function cleanText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function strictProfile(term: Partial<GlossaryTermDoc>): StrictProfile {
  const full = String(term.term || "").trim();
  /* Brand names in brackets, such as (ConvertKit, MailerLite), stay out of the match. */
  const head = full.replace(/\([^)]*\)/g, " ").trim();
  const headText = cleanText(head);
  const core = [...new Set(headText.split(" ").filter((word) => word.length >= 3 && !STOP.has(word)))];
  const phrases = [
    ...new Set(
      [headText, ...(term.synonyms || []), ...(term.keywordPhrases || []), ...(term.keywords || [])]
        .map((value) => cleanText(String(value || "")))
        .filter((value) => value.includes(" ") && value.length >= 4)
    ),
  ];
  const acronyms = [
    ...new Set(
      full
        .split(/[^A-Za-z0-9]+/)
        .filter((word) => word.length >= 2 && word.length <= 5 && word === word.toUpperCase() && /[A-Z]/.test(word))
        .map((word) => word.toLowerCase())
    ),
  ];
  return { phrases, core, acronyms };
}

function hasPhrase(text: string, phrase: string): boolean {
  return ` ${text} `.includes(` ${phrase} `);
}

/* Score one item against the strict profile. Returns null when the item is not a good match.
   nameText holds the words of the name (item name and slug). allText can add more words,
   such as tool keywords. A match needs one of these:
   - a search phrase from the term in the name (or in the tool keywords)
   - an acronym from the term
   - every main word of the term, with at least one of them in the name */
function strictScore(profile: StrictProfile, nameText: string, allText: string): number | null {
  if (!nameText) return null;
  const nameSet = new Set(nameText.split(" "));
  const allSet = new Set(allText.split(" "));
  let score = 0;
  let matched = false;

  for (const phrase of profile.phrases) {
    if (hasPhrase(nameText, phrase)) {
      score += 10;
      matched = true;
    } else if (hasPhrase(allText, phrase)) {
      score += 6;
      matched = true;
    }
  }

  const coreInAll =
    profile.core.length > 0 ? profile.core.filter((token) => hasWord(allSet, token)) : [];
  const coreInName = profile.core.filter((token) => hasWord(nameSet, token));

  for (const acronym of profile.acronyms) {
    /* A two-letter acronym such as AI is too common on its own. It needs the other words of the term. */
    if (acronym.length < 3 && profile.core.length > 0 && coreInAll.length !== profile.core.length) continue;
    if (hasWord(nameSet, acronym)) {
      score += 8;
      matched = true;
    } else if (acronym.length >= 3 && hasWord(allSet, acronym)) {
      score += 6;
      matched = true;
    }
  }

  if (profile.core.length > 0 && coreInName.length > 0 && coreInAll.length === profile.core.length) {
    score += 6 * coreInAll.length;
    matched = true;
  }

  return matched ? score : null;
}

function isGameTool(tool: (typeof tools)[number]): boolean {
  const category = String(tool.category || "");
  if (category === "Games" || category === "Puzzles" || category === "Cards" || category === "Boards") return true;
  return Boolean(tool.gameGroup || tool.puzzleGroup || tool.cardGroup || tool.boardGroup);
}

export type RelatedTool = { slug: string; name: string; description: string; category: string };

function toRelatedTool(tool: (typeof tools)[number]): RelatedTool {
  return { slug: tool.slug, name: tool.name, description: tool.description, category: tool.category };
}

export function matchToolsForTerm(term: Partial<GlossaryTermDoc>, limit = 6): RelatedTool[] {
  const curated = (Array.isArray(term.toolSlugs) ? term.toolSlugs : [])
    .map((slug) => tools.find((tool) => tool.slug === slug))
    .filter(Boolean)
    .map((tool) => toRelatedTool(tool as (typeof tools)[number]));
  /* Picked tools are the allowlist. Auto matches run only when no valid pick is set. */
  const pickedSeen = new Set<string>();
  const picked = curated.filter((tool) =>
    pickedSeen.has(tool.slug) ? false : (pickedSeen.add(tool.slug), true)
  );
  if (picked.length > 0) return picked.slice(0, limit);
  const profile = strictProfile(term);
  const scored: { tool: RelatedTool; score: number; index: number }[] = [];
  tools.forEach((tool, index) => {
    if (isGameTool(tool)) return;
    const nameText = cleanText(tool.name);
    const allText = cleanText(`${tool.name} ${tool.category} ${(tool.keywords || []).join(" ")}`);
    const score = strictScore(profile, nameText, allText);
    if (score === null) return;
    scored.push({ tool: toRelatedTool(tool), score, index });
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, limit).map((row) => row.tool);
}

export function matchDealsForTerm(term: Partial<GlossaryTermDoc>, deals: PublicDeal[], limit = 4): PublicDeal[] {
  const curated = (Array.isArray(term.dealSlugs) ? term.dealSlugs : [])
    .map((slug) => deals.find((deal) => deal.slug === slug))
    .filter(Boolean) as PublicDeal[];
  /* Picked deals are the allowlist. Auto matches run only when no valid pick is set. */
  const pickedSeen = new Set<string>();
  const picked = curated.filter((deal) =>
    pickedSeen.has(deal.id) ? false : (pickedSeen.add(deal.id), true)
  );
  if (picked.length > 0) return picked.slice(0, limit);
  const profile = strictProfile(term);
  const scored: { deal: PublicDeal; score: number; index: number }[] = [];
  deals.forEach((deal, index) => {
    /* Only the deal name and slug count. Descriptions are short and match too easily. */
    const nameText = cleanText(`${deal.name} ${String(deal.slug || "").replace(/-/g, " ")}`);
    const score = strictScore(profile, nameText, nameText);
    if (score === null) return;
    scored.push({ deal, score, index });
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, limit).map((row) => row.deal);
}

export function matchPostsForTerm(term: Partial<GlossaryTermDoc>, posts: PostRecord[], limit = 4): PostRecord[] {
  const profile = termProfile(term);
  const items = posts.map((post) => ({
    item: post,
    strong: `${post.title} ${post.tags.join(" ")} ${post.excerpt}`,
    weak: post.content.slice(0, 20000),
  }));
  return rank(profile, items, limit);
}
