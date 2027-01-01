import { Schema, model, models, type Model } from "mongoose";

/* Models for the glossary (ported from the platform6 repo). */

export type GlossaryDeepPathway = {
  title: string;
  url: string;
  type: "blog" | "tool" | "product" | "conversion";
  description?: string;
};

export type GlossaryQuestionVariation = {
  question: string;
  intentType: "Informational" | "Transactional" | "Commercial" | "Problem-Solving";
  targetAnswer: string;
};

export type GlossaryRealWorldScenario = {
  context?: string;
  stepByStep?: string[];
  citableMetric?: string;
  outcome?: string;
};

export type GlossaryNamedLink = {
  name: string;
  url?: string;
  description?: string;
};

export type GlossaryMoneyIdea = { title: string; description: string };
export type GlossaryProductIdea = { title: string; format?: string; price?: string; description: string };
export type GlossaryTrainingStep = { title: string; description: string };
export type GlossaryVideoLink = { title: string; url: string; source?: string };
export type GlossaryAiPrompt = { title: string; prompt: string };

export type GlossaryTermStatus = "Draft" | "Reviewed" | "Published";
export type GlossaryContentLevel = "Beginner" | "Intermediate" | "Advanced";

export type GlossaryTermDoc = {
  /** Stable text id used by links such as relatedTermIds. */
  id: string;
  term: string;
  slug: string;
  shortDefinition: string;
  definition: string;
  category: string;
  subCategory?: string;

  /* Answer-engine (AEO) fields and entity graph. */
  aeoSummary?: string;
  entityType?: string;
  parentTermSlug?: string;
  childTermSlugs: string[];
  deepPathways: GlossaryDeepPathway[];
  questionVariations: GlossaryQuestionVariation[];
  realWorldScenario?: GlossaryRealWorldScenario;

  /* Meaning and context. */
  origin?: string;
  traditionalMeaning?: string;
  modernUsage?: string;
  expandedExplanation?: string;

  /* Practical use. */
  howItWorks?: string;
  benefits?: string;
  commonPractices?: string;
  useCases?: string;
  whoUsesIt?: string;

  /* Money and business fields. */
  howItMakesMoney?: string;
  bestFor?: string;
  gettingStartedChecklist: string[];
  commonMistakes?: string;
  realExamples?: string;
  startupCost?: string;
  timeToFirstDollar?: string;
  skillRequired?: string;
  platformPreference?: string;
  lowPhysicalEffort: boolean;

  /* Links between terms. */
  relatedTermIds: string[];
  synonyms: string[];
  antonyms: string[];
  oppositeTerms: string[];
  seeAlso: string[];

  /* Learning notes. */
  beginnerExplanation?: string;
  advancedPerspective?: string;
  misconceptions?: string;
  warningsOrNotes?: string;

  /* Practice and media. */
  guidedPractice?: string;
  affirmations?: string;
  visualizations?: string;
  audioOrVideoResources?: string;

  /* SEO and content. */
  whyItMatters?: string;
  videoUrl?: string;
  faqs: { question: string; answer: string }[];
  caseStudies: { title: string; description: string; url?: string }[];
  takeaways: string[];
  headlines: string[];
  youtubeTitles: string[];
  pinterestIdeas: string[];
  instagramIdeas: string[];
  amazonProducts: GlossaryNamedLink[];
  websitesRanking: GlossaryNamedLink[];
  podcastsRanking: GlossaryNamedLink[];
  articleTitle?: string;
  articleContent?: string;
  keywords: string[];
  tags: string[];
  searchIntent?: string;
  metaTitle?: string;
  metaDescription?: string;
  contentLevel: GlossaryContentLevel;

  /* Trust. */
  sources?: string;
  lineageOrTradition?: string;
  scientificPerspective?: string;
  culturalNotes?: string;

  /* App fields. */
  status: GlossaryTermStatus;
  lastUpdated?: Date;
  authorOrReviewer: string;
  aiTrainingEligible: boolean;
  sponsoredBy?: string;

  /* Counters. */
  views: number;
  deepLinkClicks: number;
  aiCitationCount: number;

  /* Topic hub fields: extra blocks for the keyword page. */
  keywordPhrases: string[];
  moneyIdeas: GlossaryMoneyIdea[];
  productIdeas: GlossaryProductIdea[];
  trainingSteps: GlossaryTrainingStep[];
  videos: GlossaryVideoLink[];
  aiPrompts: GlossaryAiPrompt[];
  /** Picked by hand for this term. Shown before the automatic matches. */
  toolSlugs: string[];
  dealSlugs: string[];

  /* Legacy fields kept for imported data. */
  niche?: string;
  imageUrl?: string;
  isFeatured: boolean;
  imagePrompt?: string;
  productPrompt?: string;
  socialPrompt?: string;

  createdAt: Date;
  updatedAt: Date;
};

const GlossaryTermSchema = new Schema<GlossaryTermDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    term: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, sparse: true, index: true },
    shortDefinition: { type: String, default: "" },
    definition: { type: String, default: "" },
    category: { type: String, default: "General", index: true },
    subCategory: { type: String, default: "" },

    aeoSummary: { type: String, default: "" },
    entityType: { type: String, default: "Core Concept" },
    parentTermSlug: { type: String, default: "" },
    childTermSlugs: { type: [String], default: [] },
    deepPathways: { type: Schema.Types.Mixed, default: () => [] },
    questionVariations: { type: Schema.Types.Mixed, default: () => [] },
    realWorldScenario: { type: Schema.Types.Mixed, default: {} },

    origin: { type: String, default: "" },
    traditionalMeaning: { type: String, default: "" },
    modernUsage: { type: String, default: "" },
    expandedExplanation: { type: String, default: "" },

    howItWorks: { type: String, default: "" },
    benefits: { type: String, default: "" },
    commonPractices: { type: String, default: "" },
    useCases: { type: String, default: "" },
    whoUsesIt: { type: String, default: "" },

    howItMakesMoney: { type: String, default: "" },
    bestFor: { type: String, default: "" },
    gettingStartedChecklist: { type: [String], default: [] },
    commonMistakes: { type: String, default: "" },
    realExamples: { type: String, default: "" },
    startupCost: { type: String, default: "$0" },
    timeToFirstDollar: { type: String, default: "" },
    skillRequired: { type: String, default: "Beginner" },
    platformPreference: { type: String, default: "" },
    lowPhysicalEffort: { type: Boolean, default: false },

    relatedTermIds: { type: [String], default: [] },
    synonyms: { type: [String], default: [] },
    antonyms: { type: [String], default: [] },
    oppositeTerms: { type: [String], default: [] },
    seeAlso: { type: [String], default: [] },

    beginnerExplanation: { type: String, default: "" },
    advancedPerspective: { type: String, default: "" },
    misconceptions: { type: String, default: "" },
    warningsOrNotes: { type: String, default: "" },

    guidedPractice: { type: String, default: "" },
    affirmations: { type: String, default: "" },
    visualizations: { type: String, default: "" },
    audioOrVideoResources: { type: String, default: "" },

    whyItMatters: { type: String, default: "" },
    videoUrl: { type: String, default: "" },
    faqs: { type: Schema.Types.Mixed, default: () => [] },
    caseStudies: { type: Schema.Types.Mixed, default: () => [] },
    takeaways: { type: [String], default: [] },
    headlines: { type: [String], default: [] },
    youtubeTitles: { type: [String], default: [] },
    pinterestIdeas: { type: [String], default: [] },
    instagramIdeas: { type: [String], default: [] },
    amazonProducts: { type: Schema.Types.Mixed, default: () => [] },
    websitesRanking: { type: Schema.Types.Mixed, default: () => [] },
    podcastsRanking: { type: Schema.Types.Mixed, default: () => [] },
    articleTitle: { type: String, default: "" },
    articleContent: { type: String, default: "" },
    keywords: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    searchIntent: { type: String, default: "" },
    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    contentLevel: { type: String, enum: ["Beginner", "Intermediate", "Advanced"], default: "Beginner" },

    sources: { type: String, default: "" },
    lineageOrTradition: { type: String, default: "" },
    scientificPerspective: { type: String, default: "" },
    culturalNotes: { type: String, default: "" },

    status: { type: String, enum: ["Draft", "Reviewed", "Published"], default: "Published", index: true },
    lastUpdated: { type: Date, default: Date.now },
    authorOrReviewer: { type: String, default: "TryTools Editorial Team" },
    aiTrainingEligible: { type: Boolean, default: true },
    sponsoredBy: { type: String, default: "" },

    views: { type: Number, default: 0 },
    deepLinkClicks: { type: Number, default: 0 },
    aiCitationCount: { type: Number, default: 0 },

    keywordPhrases: { type: [String], default: [] },
    moneyIdeas: { type: Schema.Types.Mixed, default: () => [] },
    productIdeas: { type: Schema.Types.Mixed, default: () => [] },
    trainingSteps: { type: Schema.Types.Mixed, default: () => [] },
    videos: { type: Schema.Types.Mixed, default: () => [] },
    aiPrompts: { type: Schema.Types.Mixed, default: () => [] },
    toolSlugs: { type: [String], default: [] },
    dealSlugs: { type: [String], default: [] },

    niche: { type: String, default: "" },
    imageUrl: { type: String, default: "" },
    isFeatured: { type: Boolean, default: false, index: true },
    imagePrompt: { type: String, default: "" },
    productPrompt: { type: String, default: "" },
    socialPrompt: { type: String, default: "" },
  },
  { timestamps: true }
);

GlossaryTermSchema.index({ entityType: 1 });

export const GlossaryTerm: Model<GlossaryTermDoc> =
  (models.GlossaryTerm as Model<GlossaryTermDoc>) ||
  model<GlossaryTermDoc>("GlossaryTerm", GlossaryTermSchema);

export type GlossarySearchGapDoc = {
  query: string;
  searchCount: number;
  lastSearchedAt: Date;
  status: "pending" | "created" | "dismissed";
  createdTermSlug?: string;
  createdAt: Date;
  updatedAt: Date;
};

const GlossarySearchGapSchema = new Schema<GlossarySearchGapDoc>(
  {
    query: { type: String, required: true, unique: true, lowercase: true, trim: true },
    searchCount: { type: Number, default: 1 },
    lastSearchedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ["pending", "created", "dismissed"], default: "pending", index: true },
    createdTermSlug: { type: String, default: "" },
  },
  { timestamps: true }
);

export const GlossarySearchGap: Model<GlossarySearchGapDoc> =
  (models.GlossarySearchGap as Model<GlossarySearchGapDoc>) ||
  model<GlossarySearchGapDoc>("GlossarySearchGap", GlossarySearchGapSchema);
