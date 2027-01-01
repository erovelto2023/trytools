import { tools } from "./tools";
import type { GlossaryTermDoc } from "./glossary-models";
import type { PostRecord } from "./blog";
import type { PublicDeal } from "./affiliates";

/* Find the TryTools tools, deals and posts that fit a glossary keyword.
   A term can also list its own picks: toolSlugs and dealSlugs.
   The automatic match uses the words of the term, its keywords, synonyms and search phrases. */

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was", "were", "how",
  "what", "why", "when", "who", "into", "not", "but", "can", "all", "any", "our", "out", "use",
  "using", "used", "make", "makes", "making", "get", "gets", "more", "most", "new", "one", "two",
  "way", "ways", "per", "via", "its", "their", "they", "them", "has", "have", "had", "will", "just",
  "also", "than", "then", "about", "over", "under", "after", "before", "between", "through",
  "without", "free", "best", "top", "good", "great", "simple", "easy", "quick", "online",
  "digital", "business", "businesses", "tool", "tools", "software", "platform", "platforms", "app",
  "apps", "service", "services", "company", "companies", "system", "systems", "guide", "help",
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
  if (set.has(token + "s")) return true;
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
    /* Tools need a clear link. Deals and posts can match on one good word. */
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

export type RelatedTool = { slug: string; name: string; description: string; category: string };

function toRelatedTool(tool: (typeof tools)[number]): RelatedTool {
  return { slug: tool.slug, name: tool.name, description: tool.description, category: tool.category };
}

export function matchToolsForTerm(term: Partial<GlossaryTermDoc>, limit = 6): RelatedTool[] {
  const curated = (Array.isArray(term.toolSlugs) ? term.toolSlugs : [])
    .map((slug) => tools.find((tool) => tool.slug === slug))
    .filter(Boolean)
    .map((tool) => toRelatedTool(tool as (typeof tools)[number]));
  const profile = termProfile(term);
  /* Games and puzzles are never useful for a business topic. Skip them in the auto match. */
  const gameCategories = new Set(["Games", "Puzzles", "Cards", "Boards"]);
  const items = tools
    .filter((tool) => !gameCategories.has(tool.category))
    .map((tool) => ({
      item: toRelatedTool(tool),
      strong: `${tool.name} ${tool.category} ${tool.keywords.join(" ")}`,
      weak: `${tool.description} ${tool.about}`,
    }));
  const auto = rank(profile, items, limit, true);
  const seen = new Set<string>();
  return [...curated, ...auto]
    .filter((tool) => (seen.has(tool.slug) ? false : (seen.add(tool.slug), true)))
    .slice(0, limit);
}

export function matchDealsForTerm(term: Partial<GlossaryTermDoc>, deals: PublicDeal[], limit = 4): PublicDeal[] {
  const curated = (Array.isArray(term.dealSlugs) ? term.dealSlugs : [])
    .map((slug) => deals.find((deal) => deal.slug === slug))
    .filter(Boolean) as PublicDeal[];
  const profile = termProfile(term);
  const items = deals.map((deal) => ({
    item: deal,
    strong: `${deal.name} ${deal.slug.replace(/-/g, " ")}`,
    weak: deal.description,
  }));
  const auto = rank(profile, items, limit);
  const seen = new Set<string>();
  return [...curated, ...auto]
    .filter((deal) => (seen.has(deal.id) ? false : (seen.add(deal.id), true)))
    .slice(0, limit);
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
