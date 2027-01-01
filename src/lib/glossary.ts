import { dbConnect } from "./mongodb";
import { GlossarySearchGap, GlossaryTerm, type GlossaryTermDoc } from "./glossary-models";
import { slugify } from "./markdown";
import { buildStarterSeedTerms, DETAILED_GLOSSARY_SEED } from "./glossary-seed";

/* Server-side data functions for the glossary. Only call these on the server.
   Login and role checks live in the API routes and pages that call them. */

export type GlossaryTermRecord = GlossaryTermDoc & { _id?: string };

export type GlossaryGapRecord = {
  _id: string;
  query: string;
  searchCount: number;
  lastSearchedAt: string;
  status: "pending" | "created" | "dismissed";
  createdTermSlug?: string;
};

export type GlossaryFormData = Record<string, unknown>;

const STRING_FIELDS = [
  "benefits",
  "commonPractices",
  "useCases",
  "whoUsesIt",
  "misconceptions",
  "commonMistakes",
  "warningsOrNotes",
  "howItWorks",
  "origin",
  "traditionalMeaning",
  "modernUsage",
  "expandedExplanation",
  "beginnerExplanation",
  "advancedPerspective",
  "howItMakesMoney",
  "bestFor",
  "whyItMatters",
  "shortDefinition",
  "definition",
  "aeoSummary",
  "articleTitle",
  "articleContent",
  "videoUrl",
];

const ARRAY_FIELDS = [
  "takeaways",
  "gettingStartedChecklist",
  "synonyms",
  "keywords",
  "keywordPhrases",
  "toolSlugs",
  "dealSlugs",
  "tags",
  "headlines",
  "youtubeTitles",
  "pinterestIdeas",
  "instagramIdeas",
  "antonyms",
  "oppositeTerms",
  "seeAlso",
  "childTermSlugs",
];

const LINK_FIELDS = ["amazonProducts", "websitesRanking", "podcastsRanking"];

/* Fix types before save, so imported JSON with loose shapes still saves. */
export function normalizeGlossaryFields(input: Record<string, unknown>): Record<string, unknown> {
  const term: Record<string, unknown> = { ...input };
  delete term._id;

  for (const field of STRING_FIELDS) {
    const value = term[field];
    if (Array.isArray(value)) {
      term[field] = value.map((item) => String(item).trim()).filter(Boolean).join(". ");
    }
  }

  for (const field of ARRAY_FIELDS) {
    const value = term[field];
    if (typeof value === "string") {
      const raw = value.trim();
      term[field] = raw
        ? raw
            .split(/[\n,;]+/)
            .map((part) => part.trim())
            .filter(Boolean)
        : [];
    }
  }

  for (const field of LINK_FIELDS) {
    const value = term[field];
    if (Array.isArray(value)) {
      term[field] = value.map((item) =>
        typeof item === "string" ? { name: item, url: "" } : item
      );
    } else if (typeof value === "string" && value.trim() !== "") {
      term[field] = [{ name: value.trim(), url: "" }];
    }
  }

  if (typeof term.tags === "string") term.tags = [];

  return term;
}

function plain(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || `term-${Date.now().toString(36)}`;
  let candidate = root;
  let counter = 2;
  for (;;) {
    const clash = await GlossaryTerm.exists({
      slug: candidate,
      ...(excludeId ? { id: { $ne: excludeId } } : {}),
    });
    if (!clash) return candidate;
    candidate = `${root}-${counter}`;
    counter += 1;
  }
}

const SUMMARY_FIELDS =
  "id term slug category subCategory entityType shortDefinition aeoSummary definition articleTitle articleContent imageUrl videoUrl amazonProducts websitesRanking podcastsRanking caseStudies youtubeTitles pinterestIdeas instagramIdeas imagePrompt productPrompt socialPrompt faqs questionVariations tags views deepLinkClicks startupCost timeToFirstDollar skillRequired contentLevel isFeatured updatedAt lastUpdated";

/* A term is indexable when it has real content, not a starter placeholder.
   Search engines skip stub pages until the guide is written. */
export function isGlossaryTermIndexable(
  term: Pick<
    GlossaryTermRecord,
    | "definition"
    | "aeoSummary"
    | "articleContent"
    | "expandedExplanation"
    | "howItWorks"
    | "whyItMatters"
    | "howItMakesMoney"
    | "faqs"
  >
): boolean {
  const definition = String(term.definition || "").toLowerCase();
  if (definition.includes("is being written") || definition.includes("coming soon")) return false;
  const body = [
    term.definition,
    term.aeoSummary,
    term.articleContent,
    term.expandedExplanation,
    term.howItWorks,
    term.whyItMatters,
    term.howItMakesMoney,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (body.length >= 220) return true;
  return (term.faqs || []).length >= 2 && body.length >= 120;
}

/* Public list for the glossary home page. Published terms only. */
export async function listPublishedTerms(options: { limit?: number } = {}) {
  await dbConnect();
  const terms = await GlossaryTerm.find({ status: "Published" })
    .select(`${SUMMARY_FIELDS} _id`)
    .sort({ term: 1 })
    .limit(options.limit ?? 5000)
    .lean();
  return plain(terms) as GlossaryTermRecord[];
}

/* Full public list for study mode, the quiz, related terms and auto-links. */
export async function listGlossaryTermsForGraph(options: { limit?: number } = {}) {
  await dbConnect();
  const terms = await GlossaryTerm.find({ status: "Published" })
    .sort({ term: 1 })
    .limit(options.limit ?? 5000)
    .lean();
  return plain(terms) as GlossaryTermRecord[];
}

/* Admin list: every status and every field. */
export async function listAllGlossaryTerms() {
  await dbConnect();
  const terms = await GlossaryTerm.find({}).sort({ term: 1 }).lean();
  return plain(terms) as GlossaryTermRecord[];
}

export async function getGlossaryTermBySlug(slug: string, includeDrafts = false) {
  await dbConnect();
  const filter: Record<string, unknown> = { slug };
  if (!includeDrafts) filter.status = "Published";
  const term = await GlossaryTerm.findOne(filter).lean();
  return term ? (plain(term) as GlossaryTermRecord) : null;
}

export async function getGlossaryTermById(id: string) {
  await dbConnect();
  const term = await GlossaryTerm.findOne({ id }).lean();
  return term ? (plain(term) as GlossaryTermRecord) : null;
}

export async function incrementGlossaryView(slug: string) {
  try {
    await dbConnect();
    await GlossaryTerm.updateOne({ slug }, { $inc: { views: 1 } });
  } catch (error) {
    console.error("[glossary] view count failed", error);
  }
}

export async function createGlossaryTerm(data: GlossaryFormData) {
  await dbConnect();
  const termName = String(data.term ?? "").trim();
  if (!termName) return { error: "Term name is required." };
  const definition = String(data.definition ?? "").trim();
  if (!definition) return { error: "Definition is required." };

  const normalized = normalizeGlossaryFields(data);
  const id =
    typeof data.id === "string" && data.id.trim()
      ? data.id.trim()
      : `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  if (await GlossaryTerm.exists({ id })) {
    return { error: "A term with this id already exists." };
  }

  const slug = await uniqueSlug(String(data.slug ?? "") || termName, id);

  try {
    const created = await GlossaryTerm.create({
      ...normalized,
      id,
      term: termName,
      slug,
      lastUpdated: new Date(),
    });
    return { success: true as const, term: plain(created) as GlossaryTermRecord };
  } catch (error) {
    console.error("[glossary] create failed", error);
    return { error: error instanceof Error ? error.message : "Could not create the term." };
  }
}

export async function updateGlossaryTerm(data: GlossaryFormData) {
  await dbConnect();
  const id = String(data.id ?? "").trim();
  if (!id) return { error: "Term id is required." };

  const existing = await GlossaryTerm.findOne({ id });
  if (!existing) return { error: "Term not found." };

  const normalized = normalizeGlossaryFields(data);
  const termName = String(data.term ?? existing.term).trim();
  normalized.term = termName;

  const wantedSlug = String(data.slug ?? "").trim();
  if (wantedSlug && wantedSlug !== existing.slug) {
    normalized.slug = await uniqueSlug(wantedSlug, id);
  } else if (termName !== existing.term && !wantedSlug) {
    normalized.slug = await uniqueSlug(termName, id);
  }

  normalized.lastUpdated = new Date();

  try {
    const updated = await GlossaryTerm.findOneAndUpdate({ id }, normalized, { new: true });
    return { success: true as const, term: plain(updated) as GlossaryTermRecord };
  } catch (error) {
    console.error("[glossary] update failed", error);
    return { error: error instanceof Error ? error.message : "Could not save the term." };
  }
}

export async function deleteGlossaryTerm(id: string) {
  await dbConnect();
  const result = await GlossaryTerm.deleteOne({ id });
  if (!result.deletedCount) return { error: "Term not found." };
  return { success: true as const };
}

export async function deleteGlossaryTerms(ids: string[]) {
  await dbConnect();
  const clean = ids.map((id) => String(id)).filter(Boolean);
  if (!clean.length) return { success: true as const, removed: 0 };
  const result = await GlossaryTerm.deleteMany({ id: { $in: clean } });
  return { success: true as const, removed: result.deletedCount ?? 0 };
}

export async function bulkCreateGlossaryTerms(terms: GlossaryFormData[]) {
  await dbConnect();
  if (!Array.isArray(terms) || terms.length === 0) {
    return { error: "No terms were provided." };
  }

  const existing = await GlossaryTerm.find({}, { term: 1, slug: 1, id: 1 }).lean();
  const existingNames = new Set(existing.map((item) => String(item.term || "").toLowerCase()));
  const existingSlugs = new Set(existing.map((item) => String(item.slug || "")));
  const existingIds = new Set(existing.map((item) => String(item.id || "")));

  const prepared: Record<string, unknown>[] = [];
  const skipped: string[] = [];

  terms.forEach((raw, index) => {
    const termName = String(raw?.term ?? "").trim();
    if (!termName) {
      skipped.push(`Row ${index + 1}: missing term name`);
      return;
    }
    if (existingNames.has(termName.toLowerCase())) {
      skipped.push(`${termName}: already exists`);
      return;
    }

    const normalized = normalizeGlossaryFields(raw);
    const baseSlug = slugify(String(raw.slug ?? "") || termName) || `term-${index}`;
    let slug = baseSlug;
    let counter = 2;
    while (existingSlugs.has(slug)) {
      slug = `${baseSlug}-${counter}`;
      counter += 1;
    }
    existingSlugs.add(slug);
    existingNames.add(termName.toLowerCase());

    let id = String(raw.id ?? "").trim();
    if (!id || existingIds.has(id)) {
      id = `g-bulk-${Date.now().toString(36)}-${index}`;
    }
    existingIds.add(id);

    prepared.push({
      ...normalized,
      id,
      term: termName,
      slug,
      status: raw.status ?? "Published",
      lastUpdated: new Date(),
    });
  });

  if (prepared.length === 0) {
    return { success: true as const, count: 0, skipped };
  }

  try {
    await GlossaryTerm.insertMany(prepared, { ordered: false });
    return { success: true as const, count: prepared.length, skipped };
  } catch (error) {
    console.error("[glossary] bulk import failed", error);
    return {
      error: error instanceof Error ? error.message : "Could not import the terms.",
      skipped,
    };
  }
}

export async function findDuplicateGlossaryTerms(category?: string) {
  await dbConnect();
  const matchStage = category ? { category } : {};
  const duplicates = await GlossaryTerm.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: { $toLower: "$term" },
        count: { $sum: 1 },
        terms: { $push: "$$ROOT" },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);
  return plain(duplicates) as Record<string, unknown>[];
}

export async function removeDuplicateGlossaryTerms() {
  await dbConnect();
  const duplicates = await GlossaryTerm.aggregate([
    {
      $group: {
        _id: { $toLower: "$term" },
        count: { $sum: 1 },
        docs: { $push: { id: "$id", createdAt: "$createdAt" } },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);

  if (duplicates.length === 0) return { success: true as const, removed: 0 };

  const idsToDelete: string[] = [];
  for (const group of duplicates) {
    const sorted = [...group.docs].sort(
      (a: { createdAt?: Date }, b: { createdAt?: Date }) =>
        new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()
    );
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i].id) idsToDelete.push(sorted[i].id);
    }
  }

  if (idsToDelete.length > 0) {
    await GlossaryTerm.deleteMany({ id: { $in: idsToDelete } });
  }
  return { success: true as const, removed: idsToDelete.length };
}

export async function scrubGlossaryUrls() {
  await dbConnect();
  const terms = await GlossaryTerm.find({});
  let updatedTerms = 0;
  let scrubbedFields = 0;

  const cleanUrl = (url: unknown) => {
    if (!url || typeof url !== "string") return "";
    const value = url.trim().toLowerCase();
    if (
      value === "" ||
      value === "#" ||
      value.includes("example.com") ||
      value.includes("yoursite.com") ||
      value.includes("mysite.com") ||
      value.includes("domain.com") ||
      value.includes("insert_url") ||
      value === "http://" ||
      value === "https://"
    ) {
      return "";
    }
    return url.trim();
  };

  for (const term of terms) {
    let changed = false;
    for (const field of LINK_FIELDS) {
      const list = term[field as keyof typeof term] as unknown;
      if (Array.isArray(list)) {
        const cleaned = list.map((item) => {
          const entry = item as { url?: string };
          const original = entry?.url;
          const url = cleanUrl(original);
          if (original !== url) {
            changed = true;
            scrubbedFields += 1;
            return { ...entry, url };
          }
          return item;
        });
        if (changed) (term as unknown as Record<string, unknown>)[field] = cleaned;
      }
    }
    const video = term.videoUrl;
    if (typeof video === "string" && cleanUrl(video) !== video) {
      term.videoUrl = cleanUrl(video);
      changed = true;
      scrubbedFields += 1;
    }
    if (changed) {
      await term.save();
      updatedTerms += 1;
    }
  }
  return { success: true as const, updatedTerms, scrubbedFields };
}

export async function backfillAiPrompts() {
  await dbConnect();
  const terms = await GlossaryTerm.find({});
  let updatedCount = 0;

  for (const term of terms) {
    let changed = false;
    const name = term.term;
    if (!term.imagePrompt || term.imagePrompt.trim() === "") {
      term.imagePrompt = `A high-quality, professional 3D render or cinematic photograph representing ${name}, designed for a modern business and marketing blog background. Clean composition, vibrant but professional colors, 4k resolution.`;
      changed = true;
    }
    if (!term.productPrompt || term.productPrompt.trim() === "") {
      term.productPrompt = `I want to create a unique product related to "${name}". Please brainstorm 5 distinct product ideas, ranging from digital downloads (ebooks/templates) to physical goods. For each idea, explain the target audience and the primary value proposition.`;
      changed = true;
    }
    if (!term.socialPrompt || term.socialPrompt.trim() === "") {
      term.socialPrompt = `Create a comprehensive 7-day social media content plan for "${name}". Include hooks for TikTok/Reels, educational captions for Instagram, and a thought-leadership thread for X (Twitter). Focus on how this topic helps small business owners.`;
      changed = true;
    }
    if (changed) {
      await term.save();
      updatedCount += 1;
    }
  }
  return { success: true as const, updatedCount };
}

export async function normalizeGlossaryData() {
  await dbConnect();
  const collection = GlossaryTerm.collection;
  const terms = await collection.find({}).toArray();
  let updatedCount = 0;

  for (const term of terms) {
    let changed = false;
    const update: Record<string, unknown> = {};
    for (const field of LINK_FIELDS) {
      const list = (term as Record<string, unknown>)[field];
      if (!Array.isArray(list)) continue;
      let fieldChanged = false;
      const normalized = list.map((item) => {
        if (typeof item === "string") {
          fieldChanged = true;
          return { name: item, url: "" };
        }
        if (!item || typeof item !== "object") {
          fieldChanged = true;
          return { name: String(item ?? ""), url: "" };
        }
        const entry = item as Record<string, unknown>;
        if (entry.name === undefined || entry.url === undefined) {
          fieldChanged = true;
          return {
            name: entry.name || entry.title || entry.label || JSON.stringify(entry),
            url: entry.url || entry.link || "",
          };
        }
        return item;
      });
      if (fieldChanged) {
        update[field] = normalized;
        changed = true;
      }
    }
    if (changed) {
      await collection.updateOne({ _id: term._id }, { $set: update });
      updatedCount += 1;
    }
  }
  return { success: true as const, updatedCount };
}

export async function verifyYouTubeLinksBatch(
  termsToVerify: { id: string; term: string; videoUrl: string }[]
) {
  const brokenTerms: { id: string; term: string; videoUrl: string; reason: string }[] = [];

  await Promise.all(
    termsToVerify.map(async (item) => {
      if (!item.videoUrl) return;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(item.videoUrl)}&format=json`,
          { signal: controller.signal }
        );
        clearTimeout(timeoutId);
        if (res.status === 404 || res.status === 400) {
          brokenTerms.push({
            id: item.id,
            term: item.term,
            videoUrl: item.videoUrl,
            reason: "Video not found or unavailable",
          });
        }
      } catch (error) {
        const name = (error as { name?: string })?.name;
        if (name === "AbortError") {
          console.warn(`[glossary] timeout verifying video: ${item.videoUrl}`);
        } else {
          brokenTerms.push({
            id: item.id,
            term: item.term,
            videoUrl: item.videoUrl,
            reason: "Verification failed (network error)",
          });
        }
      }
    })
  );

  return {
    success: true as const,
    count: termsToVerify.length,
    brokenCount: brokenTerms.length,
    brokenTerms,
  };
}

export async function getGlossaryHealthData() {
  await dbConnect();
  const terms = await GlossaryTerm.find({}).lean();
  const categories = [...new Set(terms.map((term) => term.category).filter(Boolean))];

  const healthData = categories.map((category) => {
    const catTerms = terms.filter((term) => term.category === category);
    const total = catTerms.length || 1;
    const withVideo = catTerms.filter((term) => term.videoUrl).length;
    const withLinks = catTerms.filter(
      (term) => (term.amazonProducts && term.amazonProducts.length > 0) || (term.websitesRanking?.length ?? 0) > 0
    ).length;
    const withFaqs = catTerms.filter((term) => term.faqs && term.faqs.length > 0).length;
    const withChecklist = catTerms.filter(
      (term) => term.gettingStartedChecklist && term.gettingStartedChecklist.length > 0
    ).length;
    const totalViews = catTerms.reduce((sum, term) => sum + (term.views || 0), 0);

    return {
      category,
      count: catTerms.length,
      videoProgress: Math.round((withVideo / total) * 100),
      linkProgress: Math.round((withLinks / total) * 100),
      faqProgress: Math.round((withFaqs / total) * 100),
      checklistProgress: Math.round((withChecklist / total) * 100),
      engagementScore: totalViews,
      overallCompletion: Math.round(
        ((withVideo + withLinks + withFaqs + withChecklist) / (total * 4)) * 100
      ),
    };
  });

  return {
    healthData: healthData.sort((a, b) => b.overallCompletion - a.overallCompletion),
    totalTerms: terms.length,
    totalViews: terms.reduce((sum, term) => sum + (term.views || 0), 0),
  };
}

export async function logMissingSearch(rawQuery: string) {
  const query = (rawQuery || "").trim().toLowerCase();
  if (!query || query.length < 2 || query.length > 80) return { success: false as const };
  await dbConnect();
  await GlossarySearchGap.findOneAndUpdate(
    { query },
    {
      $inc: { searchCount: 1 },
      $set: { lastSearchedAt: new Date() },
      $setOnInsert: { status: "pending" },
    },
    { upsert: true, new: true }
  );
  return { success: true as const };
}

export async function getGlossarySearchGaps() {
  await dbConnect();
  const gaps = await GlossarySearchGap.find({})
    .sort({ searchCount: -1, lastSearchedAt: -1 })
    .limit(200)
    .lean();
  return plain(gaps) as GlossaryGapRecord[];
}

export async function updateSearchGapStatus(
  id: string,
  status: "pending" | "created" | "dismissed",
  createdTermSlug?: string
) {
  await dbConnect();
  await GlossarySearchGap.findByIdAndUpdate(id, {
    status,
    ...(createdTermSlug ? { createdTermSlug } : {}),
  });
  return { success: true as const };
}

export async function deleteSearchGap(id: string) {
  await dbConnect();
  await GlossarySearchGap.findByIdAndDelete(id);
  return { success: true as const };
}

/* Fill an empty glossary with the starter terms. Safe to run more than once. */
export async function seedDefaultGlossary() {
  await dbConnect();
  const existing = await GlossaryTerm.find({}, { term: 1, slug: 1 }).lean();
  const knownNames = new Set(existing.map((item) => String(item.term || "").toLowerCase()));
  const usedSlugs = new Set(existing.map((item) => String(item.slug || "")));

  const seedTerms = [...DETAILED_GLOSSARY_SEED, ...buildStarterSeedTerms()];
  const toInsert: Record<string, unknown>[] = [];
  let skipped = 0;

  seedTerms.forEach((seed, index) => {
    const name = String(seed.term || "").trim();
    if (!name || knownNames.has(name.toLowerCase())) {
      skipped += 1;
      return;
    }
    const baseSlug = slugify(String(seed.slug ?? "") || name) || `term-${index}`;
    let slug = baseSlug;
    let counter = 2;
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug}-${counter}`;
      counter += 1;
    }
    usedSlugs.add(slug);
    knownNames.add(name.toLowerCase());
    toInsert.push({
      ...seed,
      id: `g-seed-${index + 1}`,
      slug,
      views: 0,
      isFeatured: false,
      status: seed.status ?? "Published",
      lastUpdated: new Date(),
    });
  });

  if (toInsert.length > 0) {
    await GlossaryTerm.insertMany(toInsert);
  }
  return { success: true as const, added: toInsert.length, skipped };
}
