import { Schema, model, models, type Model } from "mongoose";
import { PLAN_IDS, type PlanId, type PlanStatus } from "./plans";
import type { AdPlacement } from "./ad-constants";
import type { AffiliatePageType } from "./affiliate-pages";
import type { PostLayout } from "./blog-query";
import type { PostEngagement } from "./engagement";

export type UserRole = "user" | "admin";

export type UserDoc = {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  plan: PlanId;
  planStatus: PlanStatus;
  planSource: string;
  planRenewsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  suspended: boolean;
  lastLoginAt: Date | null;
  notes: string;
  favorites: string[];
  /** Blog post slugs the member saved for later. */
  savedPosts: string[];
  /** Profile photo as a small data URL, or an https address. */
  avatar: string;
  /** The character this member plays as, from the studio cast. */
  characterId: string;
  /** Custom playing-card back as a small data URL, or empty. */
  cardBack: string;
  bio: string;
  location: string;
  website: string;
  company: string;
  phone: string;
  /** Public profile address, such as "alex-blue". Absent until published. */
  handle?: string;
  /** True when the profile can be shown at /u/<handle>. */
  publicProfile: boolean;
  /** True when the daily boards show "Anonymous" instead of a short name. */
  anonymousBoards: boolean;
  /** Short code for an invite link, such as "k7m2pq". */
  referralCode?: string;
  /** The account that invited this one. Set once. */
  referredBy?: string;
  referredAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const UserSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    plan: { type: String, enum: PLAN_IDS, default: "free", index: true },
    planStatus: {
      type: String,
      enum: ["active", "trialing", "past_due", "canceled", "expired"],
      default: "active",
    },
    planSource: { type: String, default: "manual" },
    planRenewsAt: { type: Date, default: null },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    suspended: { type: Boolean, default: false, index: true },
    lastLoginAt: { type: Date, default: null },
    notes: { type: String, default: "", maxlength: 1000 },
    favorites: { type: [String], default: [] },
    savedPosts: { type: [String], default: [] },
    avatar: { type: String, default: "", maxlength: 300000 },
    characterId: { type: String, default: "", maxlength: 40 },
    cardBack: { type: String, default: "", maxlength: 400000 },
    bio: { type: String, default: "", maxlength: 500 },
    location: { type: String, default: "", maxlength: 80 },
    website: { type: String, default: "", maxlength: 200 },
    company: { type: String, default: "", maxlength: 80 },
    phone: { type: String, default: "", maxlength: 40 },
    handle: { type: String, lowercase: true, trim: true, maxlength: 30 },
    publicProfile: { type: Boolean, default: false },
    anonymousBoards: { type: Boolean, default: false },
    referralCode: { type: String, lowercase: true, trim: true, maxlength: 16 },
    referredBy: { type: String, default: undefined },
    referredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

/* An address is optional, and only one account can hold each one. */
UserSchema.index({ handle: 1 }, { unique: true, sparse: true });
UserSchema.index({ referralCode: 1 }, { unique: true, sparse: true });
UserSchema.index({ referredBy: 1 });

export type PostDoc = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  author: string;
  tags: string[];
  published: boolean;
  membersOnly: boolean;
  /** Cheapest plan that can read a members-only post: free, pro or premium. */
  minPlan: "free" | "pro" | "premium";
  previewParagraphs: number;
  /** When set, a published post goes live at this time. */
  scheduledAt: Date | null;
  /** Secret token for the private draft preview link. */
  previewToken: string;
  /** Tools linked to this post. Shown on the post and on the tool pages. */
  toolSlugs: string[];
  /** Page design for this post: classic, feature, guide, review, advertorial or brief. */
  layout: PostLayout;
  /** Sponsor or partner name for the Advertorial top strip. */
  sponsor: string;
  /** YouTube, Vimeo or direct video file link shown in the post. */
  videoUrl: string;
  /** Polls, ratings, surveys and quizzes for this post. */
  engagements: PostEngagement[];
  /** Short points shown under the post title. */
  keyPoints: string[];
  /** Common questions and answers shown near the end of the post. */
  faqs: { question: string; answer: string }[];
  /** Series name for posts that belong together. */
  series: string;
  /** Part number in the series, starting at 1. */
  seriesOrder: number;
  /** Slugs of posts the admin connected to this one. Links work both ways. */
  connectedSlugs: string[];
  /** Short author bio shown in the author box. */
  authorBio: string;
  /** When the new-post email was last sent to the email list. */
  lastEmailedAt: Date | null;
  affiliateId: string | null;
  views: number;
  createdAt: Date;
  updatedAt: Date;
};

const PostSchema = new Schema<PostDoc>(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, index: true },
    excerpt: { type: String, default: "", maxlength: 320 },
    content: { type: String, default: "" },
    coverImage: { type: String, default: "" },
    author: { type: String, default: "TryTools Team" },
    tags: { type: [String], default: [] },
    published: { type: Boolean, default: false, index: true },
    membersOnly: { type: Boolean, default: false },
    minPlan: { type: String, enum: PLAN_IDS, default: "free" },
    previewParagraphs: { type: Number, default: 2, min: 0, max: 12 },
    scheduledAt: { type: Date, default: null },
    previewToken: { type: String, default: "", index: true },
    toolSlugs: { type: [String], default: [] },
    layout: {
      type: String,
      enum: ["classic", "feature", "guide", "review", "advertorial", "brief"],
      default: "classic",
    },
    sponsor: { type: String, default: "", maxlength: 80 },
    videoUrl: { type: String, default: "", maxlength: 600 },
    engagements: { type: Schema.Types.Mixed, default: () => [] },
    keyPoints: { type: [String], default: [] },
    faqs: { type: Schema.Types.Mixed, default: () => [] },
    series: { type: String, default: "", maxlength: 120 },
    seriesOrder: { type: Number, default: 0, min: 0, max: 999 },
    connectedSlugs: { type: [String], default: [] },
    authorBio: { type: String, default: "", maxlength: 400 },
    lastEmailedAt: { type: Date, default: null },
    affiliateId: { type: String, default: null },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type AffiliatePlacement = "floating" | "inline" | "both";

export type AffiliateDoc = {
  name: string;
  url: string;
  /** Public page slug for /deals. Empty on old records. */
  slug?: string;
  description: string;
  imageUrl: string;
  /** Wide image for the banner strip above the footer. Empty means no banner. */
  bannerImageUrl: string;
  ctaText: string;
  placement: AffiliatePlacement;
  /** Page types where the floating card appears. Missing on old records. */
  pages?: AffiliatePageType[];
  active: boolean;
  priority: number;
  clicks: number;
  createdAt: Date;
  updatedAt: Date;
};

const AffiliateSchema = new Schema<AffiliateDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    url: { type: String, required: true, trim: true },
    slug: { type: String, default: "", index: true, trim: true },
    description: { type: String, default: "", maxlength: 300 },
    imageUrl: { type: String, default: "" },
    bannerImageUrl: { type: String, default: "", maxlength: 600 },
    ctaText: { type: String, default: "Learn more" },
    placement: { type: String, enum: ["floating", "inline", "both"], default: "both" },
    pages: {
      type: [String],
      enum: ["home", "tools", "tool", "blog", "post", "landing", "games", "planner"],
      default: undefined,
    },
    active: { type: Boolean, default: true, index: true },
    priority: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type AdvertisementSource = "admin" | "request";

export type AdvertisementDoc = {
  name: string;
  title: string;
  url: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  placement: AdPlacement;
  active: boolean;
  paid: boolean;
  priority: number;
  startDate: Date;
  endDate: Date;
  durationMonths: number;
  contactName: string;
  contactEmail: string;
  notes: string;
  source: AdvertisementSource;
  clicks: number;
  createdAt: Date;
  updatedAt: Date;
};

const AdvertisementSchema = new Schema<AdvertisementDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    url: { type: String, required: true, trim: true },
    description: { type: String, default: "", maxlength: 300 },
    imageUrl: { type: String, default: "" },
    ctaText: { type: String, default: "Learn more" },
    placement: { type: String, enum: ["floating", "inline", "both"], default: "both" },
    active: { type: Boolean, default: false, index: true },
    paid: { type: Boolean, default: false, index: true },
    priority: { type: Number, default: 0 },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true, index: true },
    durationMonths: { type: Number, default: 1, min: 1, max: 12 },
    contactName: { type: String, default: "", maxlength: 120 },
    contactEmail: { type: String, default: "", lowercase: true, trim: true, maxlength: 200 },
    notes: { type: String, default: "", maxlength: 2000 },
    source: { type: String, enum: ["admin", "request"], default: "admin" },
    clicks: { type: Number, default: 0 },
  },
  { timestamps: true }
);

AdvertisementSchema.index({ active: 1, paid: 1, startDate: 1, endDate: 1 });

export type AdSettingsDoc = {
  key: string;
  checkoutLinks: Record<string, string>;
  fallbackCheckoutUrl: string;
  contactEmail: string;
  createdAt: Date;
  updatedAt: Date;
};

const AdSettingsSchema = new Schema<AdSettingsDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    checkoutLinks: { type: Schema.Types.Mixed, default: {} },
    fallbackCheckoutUrl: { type: String, default: "" },
    contactEmail: { type: String, default: "", lowercase: true, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

export type BillingEventStatus = "applied" | "ignored" | "pending_user" | "error";

export type BillingEventDoc = {
  provider: "groovesell" | "scale";
  eventId: string;
  type: string;
  email: string;
  productId: string;
  plan: PlanId | null;
  status: BillingEventStatus;
  message: string;
  raw: string;
  createdAt: Date;
  updatedAt: Date;
};

const BillingEventSchema = new Schema<BillingEventDoc>(
  {
    provider: { type: String, enum: ["groovesell", "scale"], required: true },
    eventId: { type: String, required: true, unique: true, index: true },
    type: { type: String, default: "" },
    email: { type: String, default: "", lowercase: true, index: true },
    productId: { type: String, default: "" },
    plan: { type: String, enum: PLAN_IDS, default: null },
    status: {
      type: String,
      enum: ["applied", "ignored", "pending_user", "error"],
      default: "ignored",
      index: true,
    },
    message: { type: String, default: "" },
    raw: { type: String, default: "" },
  },
  { timestamps: true }
);

export type ToolRequestDoc = {
  toolName: string;
  category: string;
  details: string;
  email: string;
  ip: string;
  userAgent: string;
  status: "new" | "reviewed";
  createdAt: Date;
  updatedAt: Date;
};

const ToolRequestSchema = new Schema<ToolRequestDoc>(
  {
    toolName: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, default: "Not sure", maxlength: 40 },
    details: { type: String, required: true, trim: true, maxlength: 2000 },
    email: { type: String, default: "", lowercase: true, trim: true },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "", maxlength: 300 },
    status: { type: String, enum: ["new", "reviewed"], default: "new", index: true },
  },
  { timestamps: true }
);

export type WordSearchListDoc = {
  userId: string;
  name: string;
  words: string[];
  createdAt: Date;
  updatedAt: Date;
};

const WordSearchListSchema = new Schema<WordSearchListDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    words: { type: [String], default: [] },
  },
  { timestamps: true }
);

export type WordSearchPuzzleDoc = {
  userId: string;
  title: string;
  spec: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const WordSearchPuzzleSchema = new Schema<WordSearchPuzzleDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    spec: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type CrosswordListDoc = {
  userId: string;
  name: string;
  words: { answer: string; clue: string }[];
  createdAt: Date;
  updatedAt: Date;
};

const CrosswordListSchema = new Schema<CrosswordListDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    words: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);

export type CrosswordPuzzleDoc = {
  userId: string;
  title: string;
  spec: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const CrosswordPuzzleSchema = new Schema<CrosswordPuzzleDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    spec: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type CrosswordBookDoc = {
  userId: string;
  title: string;
  book: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const CrosswordBookSchema = new Schema<CrosswordBookDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    book: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type DoubleListDoc = {
  userId: string;
  name: string;
  words: { answer: string; clue: string }[];
  createdAt: Date;
  updatedAt: Date;
};

const DoubleListSchema = new Schema<DoubleListDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    words: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);

export type DoublePuzzleDoc = {
  userId: string;
  title: string;
  spec: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const DoublePuzzleSchema = new Schema<DoublePuzzleDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    spec: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type DoubleBookDoc = {
  userId: string;
  title: string;
  book: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const DoubleBookSchema = new Schema<DoubleBookDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    book: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type FallenListDoc = {
  userId: string;
  name: string;
  phrases: string[];
  createdAt: Date;
  updatedAt: Date;
};

const FallenListSchema = new Schema<FallenListDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phrases: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);

export type FallenPuzzleDoc = {
  userId: string;
  title: string;
  spec: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const FallenPuzzleSchema = new Schema<FallenPuzzleDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    spec: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type FallenBookDoc = {
  userId: string;
  title: string;
  book: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const FallenBookSchema = new Schema<FallenBookDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    book: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type WordSearchBookDoc = {
  userId: string;
  title: string;
  book: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const WordSearchBookSchema = new Schema<WordSearchBookDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    book: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) || model<UserDoc>("User", UserSchema);

export const WordSearchList: Model<WordSearchListDoc> =
  (models.WordSearchList as Model<WordSearchListDoc>) ||
  model<WordSearchListDoc>("WordSearchList", WordSearchListSchema);

export const WordSearchPuzzle: Model<WordSearchPuzzleDoc> =
  (models.WordSearchPuzzle as Model<WordSearchPuzzleDoc>) ||
  model<WordSearchPuzzleDoc>("WordSearchPuzzle", WordSearchPuzzleSchema);

export const WordSearchBook: Model<WordSearchBookDoc> =
  (models.WordSearchBook as Model<WordSearchBookDoc>) ||
  model<WordSearchBookDoc>("WordSearchBook", WordSearchBookSchema);

export const CrosswordList: Model<CrosswordListDoc> =
  (models.CrosswordList as Model<CrosswordListDoc>) ||
  model<CrosswordListDoc>("CrosswordList", CrosswordListSchema);

export const CrosswordPuzzle: Model<CrosswordPuzzleDoc> =
  (models.CrosswordPuzzle as Model<CrosswordPuzzleDoc>) ||
  model<CrosswordPuzzleDoc>("CrosswordPuzzle", CrosswordPuzzleSchema);

export const CrosswordBook: Model<CrosswordBookDoc> =
  (models.CrosswordBook as Model<CrosswordBookDoc>) ||
  model<CrosswordBookDoc>("CrosswordBook", CrosswordBookSchema);

export const DoubleList: Model<DoubleListDoc> =
  (models.DoubleList as Model<DoubleListDoc>) ||
  model<DoubleListDoc>("DoubleList", DoubleListSchema);

export const DoublePuzzle: Model<DoublePuzzleDoc> =
  (models.DoublePuzzle as Model<DoublePuzzleDoc>) ||
  model<DoublePuzzleDoc>("DoublePuzzle", DoublePuzzleSchema);

export const DoubleBook: Model<DoubleBookDoc> =
  (models.DoubleBook as Model<DoubleBookDoc>) ||
  model<DoubleBookDoc>("DoubleBook", DoubleBookSchema);

export const FallenList: Model<FallenListDoc> =
  (models.FallenList as Model<FallenListDoc>) ||
  model<FallenListDoc>("FallenList", FallenListSchema);

export const FallenPuzzle: Model<FallenPuzzleDoc> =
  (models.FallenPuzzle as Model<FallenPuzzleDoc>) ||
  model<FallenPuzzleDoc>("FallenPuzzle", FallenPuzzleSchema);

export const FallenBook: Model<FallenBookDoc> =
  (models.FallenBook as Model<FallenBookDoc>) ||
  model<FallenBookDoc>("FallenBook", FallenBookSchema);

export const ToolRequest: Model<ToolRequestDoc> =
  (models.ToolRequest as Model<ToolRequestDoc>) ||
  model<ToolRequestDoc>("ToolRequest", ToolRequestSchema);

export const Post: Model<PostDoc> =
  (models.Post as Model<PostDoc>) || model<PostDoc>("Post", PostSchema);

export type PostStatDoc = {
  slug: string;
  /** Eastern day, YYYY-MM-DD. */
  day: string;
  /** Full reads: the reader could see the whole post. */
  reads: number;
  signedInReads: number;
  /** Views of a locked post by a reader who could not open it. */
  lockedViews: number;
  createdAt: Date;
  updatedAt: Date;
};

const PostStatSchema = new Schema<PostStatDoc>(
  {
    slug: { type: String, required: true, maxlength: 120 },
    day: { type: String, required: true, maxlength: 10 },
    reads: { type: Number, default: 0, min: 0 },
    signedInReads: { type: Number, default: 0, min: 0 },
    lockedViews: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

PostStatSchema.index({ slug: 1, day: 1 }, { unique: true });
PostStatSchema.index({ day: 1 });

export const PostStat: Model<PostStatDoc> =
  (models.PostStat as Model<PostStatDoc>) || model<PostStatDoc>("PostStat", PostStatSchema);

export type SubscriberDoc = {
  email: string;
  status: "subscribed" | "unsubscribed";
  /** Secret token for the unsubscribe link. */
  token: string;
  source: string;
  createdAt: Date;
  updatedAt: Date;
};

const SubscriberSchema = new Schema<SubscriberDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    status: { type: String, enum: ["subscribed", "unsubscribed"], default: "subscribed", index: true },
    token: { type: String, required: true, maxlength: 80 },
    source: { type: String, default: "blog", maxlength: 60 },
  },
  { timestamps: true }
);

export const Subscriber: Model<SubscriberDoc> =
  (models.Subscriber as Model<SubscriberDoc>) ||
  model<SubscriberDoc>("Subscriber", SubscriberSchema);

export type EngagementResponseDoc = {
  postSlug: string;
  engagementId: string;
  kind: string;
  /** "user:<id>" for members, or "anon:<token>" for guests. */
  voter: string;
  answers: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const EngagementResponseSchema = new Schema<EngagementResponseDoc>(
  {
    postSlug: { type: String, required: true, maxlength: 120, index: true },
    engagementId: { type: String, required: true, maxlength: 64 },
    kind: { type: String, default: "poll", maxlength: 20 },
    voter: { type: String, required: true, maxlength: 80 },
    answers: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);

EngagementResponseSchema.index({ engagementId: 1, voter: 1 }, { unique: true });

export const EngagementResponse: Model<EngagementResponseDoc> =
  (models.EngagementResponse as Model<EngagementResponseDoc>) ||
  model<EngagementResponseDoc>("EngagementResponse", EngagementResponseSchema);

export type PostHelpfulDoc = {
  slug: string;
  /** "user:<id>" for members, or "anon:<token>" for guests. */
  voter: string;
  helpful: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const PostHelpfulSchema = new Schema<PostHelpfulDoc>(
  {
    slug: { type: String, required: true, maxlength: 120, index: true },
    voter: { type: String, required: true, maxlength: 80 },
    helpful: { type: Boolean, required: true },
  },
  { timestamps: true }
);

PostHelpfulSchema.index({ slug: 1, voter: 1 }, { unique: true });

export const PostHelpful: Model<PostHelpfulDoc> =
  (models.PostHelpful as Model<PostHelpfulDoc>) ||
  model<PostHelpfulDoc>("PostHelpful", PostHelpfulSchema);

export type CommentStatus = "pending" | "approved" | "rejected";

export type CommentDoc = {
  postSlug: string;
  userId: string;
  name: string;
  email: string;
  body: string;
  status: CommentStatus;
  createdAt: Date;
  updatedAt: Date;
};

const CommentSchema = new Schema<CommentDoc>(
  {
    postSlug: { type: String, required: true, maxlength: 120, index: true },
    userId: { type: String, default: "", maxlength: 60 },
    name: { type: String, required: true, maxlength: 80 },
    email: { type: String, default: "", lowercase: true, maxlength: 200 },
    body: { type: String, required: true, maxlength: 2000 },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
  },
  { timestamps: true }
);

CommentSchema.index({ postSlug: 1, status: 1, createdAt: -1 });

export const Comment: Model<CommentDoc> =
  (models.Comment as Model<CommentDoc>) || model<CommentDoc>("Comment", CommentSchema);

export const Affiliate: Model<AffiliateDoc> =
  (models.Affiliate as Model<AffiliateDoc>) || model<AffiliateDoc>("Affiliate", AffiliateSchema);

export const Advertisement: Model<AdvertisementDoc> =
  (models.Advertisement as Model<AdvertisementDoc>) ||
  model<AdvertisementDoc>("Advertisement", AdvertisementSchema);

export const AdSettings: Model<AdSettingsDoc> =
  (models.AdSettings as Model<AdSettingsDoc>) || model<AdSettingsDoc>("AdSettings", AdSettingsSchema);

export const BillingEvent: Model<BillingEventDoc> =
  (models.BillingEvent as Model<BillingEventDoc>) ||
  model<BillingEventDoc>("BillingEvent", BillingEventSchema);

export type MathSquareSetDoc = {
  userId: string;
  name: string;
  min: number;
  max: number;
  createdAt: Date;
  updatedAt: Date;
};

const MathSquareSetSchema = new Schema<MathSquareSetDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    min: { type: Number, required: true, min: 1, max: 99 },
    max: { type: Number, required: true, min: 1, max: 99 },
  },
  { timestamps: true }
);

export type MathSquarePuzzleDoc = {
  userId: string;
  title: string;
  spec: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const MathSquarePuzzleSchema = new Schema<MathSquarePuzzleDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    spec: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type MathSquareBookDoc = {
  userId: string;
  title: string;
  book: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const MathSquareBookSchema = new Schema<MathSquareBookDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    book: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const MathSquareSet: Model<MathSquareSetDoc> =
  (models.MathSquareSet as Model<MathSquareSetDoc>) ||
  model<MathSquareSetDoc>("MathSquareSet", MathSquareSetSchema);

export const MathSquarePuzzle: Model<MathSquarePuzzleDoc> =
  (models.MathSquarePuzzle as Model<MathSquarePuzzleDoc>) ||
  model<MathSquarePuzzleDoc>("MathSquarePuzzle", MathSquarePuzzleSchema);

export const MathSquareBook: Model<MathSquareBookDoc> =
  (models.MathSquareBook as Model<MathSquareBookDoc>) ||
  model<MathSquareBookDoc>("MathSquareBook", MathSquareBookSchema);

export type LetterTilesListDoc = {
  userId: string;
  name: string;
  phrases: string[];
  createdAt: Date;
  updatedAt: Date;
};

const LetterTilesListSchema = new Schema<LetterTilesListDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phrases: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);

export type LetterTilesPuzzleDoc = {
  userId: string;
  title: string;
  spec: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const LetterTilesPuzzleSchema = new Schema<LetterTilesPuzzleDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    spec: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type LetterTilesBookDoc = {
  userId: string;
  title: string;
  book: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const LetterTilesBookSchema = new Schema<LetterTilesBookDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    book: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const LetterTilesList: Model<LetterTilesListDoc> =
  (models.LetterTilesList as Model<LetterTilesListDoc>) ||
  model<LetterTilesListDoc>("LetterTilesList", LetterTilesListSchema);

export const LetterTilesPuzzle: Model<LetterTilesPuzzleDoc> =
  (models.LetterTilesPuzzle as Model<LetterTilesPuzzleDoc>) ||
  model<LetterTilesPuzzleDoc>("LetterTilesPuzzle", LetterTilesPuzzleSchema);

export const LetterTilesBook: Model<LetterTilesBookDoc> =
  (models.LetterTilesBook as Model<LetterTilesBookDoc>) ||
  model<LetterTilesBookDoc>("LetterTilesBook", LetterTilesBookSchema);

export type CryptogramListDoc = {
  userId: string;
  name: string;
  phrases: string[];
  createdAt: Date;
  updatedAt: Date;
};

const CryptogramListSchema = new Schema<CryptogramListDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phrases: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);

export type CryptogramPuzzleDoc = {
  userId: string;
  title: string;
  spec: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const CryptogramPuzzleSchema = new Schema<CryptogramPuzzleDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    spec: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type CryptogramBookDoc = {
  userId: string;
  title: string;
  book: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const CryptogramBookSchema = new Schema<CryptogramBookDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    book: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const CryptogramList: Model<CryptogramListDoc> =
  (models.CryptogramList as Model<CryptogramListDoc>) ||
  model<CryptogramListDoc>("CryptogramList", CryptogramListSchema);

export const CryptogramPuzzle: Model<CryptogramPuzzleDoc> =
  (models.CryptogramPuzzle as Model<CryptogramPuzzleDoc>) ||
  model<CryptogramPuzzleDoc>("CryptogramPuzzle", CryptogramPuzzleSchema);

export const CryptogramBook: Model<CryptogramBookDoc> =
  (models.CryptogramBook as Model<CryptogramBookDoc>) ||
  model<CryptogramBookDoc>("CryptogramBook", CryptogramBookSchema);

export type NumberBlocksPuzzleDoc = {
  userId: string;
  title: string;
  spec: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const NumberBlocksPuzzleSchema = new Schema<NumberBlocksPuzzleDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    spec: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type NumberBlocksBookDoc = {
  userId: string;
  title: string;
  book: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const NumberBlocksBookSchema = new Schema<NumberBlocksBookDoc>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    book: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const NumberBlocksPuzzle: Model<NumberBlocksPuzzleDoc> =
  (models.NumberBlocksPuzzle as Model<NumberBlocksPuzzleDoc>) ||
  model<NumberBlocksPuzzleDoc>("NumberBlocksPuzzle", NumberBlocksPuzzleSchema);

export const NumberBlocksBook: Model<NumberBlocksBookDoc> =
  (models.NumberBlocksBook as Model<NumberBlocksBookDoc>) ||
  model<NumberBlocksBookDoc>("NumberBlocksBook", NumberBlocksBookSchema);

export type WordLabPuzzleDoc = {
  userId: string;
  tool: string;
  title: string;
  spec: unknown;
  design: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const WordLabPuzzleSchema = new Schema<WordLabPuzzleDoc>(
  {
    userId: { type: String, required: true, index: true },
    tool: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    spec: { type: Schema.Types.Mixed, default: {} },
    design: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const WordLabPuzzle: Model<WordLabPuzzleDoc> =
  (models.WordLabPuzzle as Model<WordLabPuzzleDoc>) ||
  model<WordLabPuzzleDoc>("WordLabPuzzle", WordLabPuzzleSchema);

export type LandingPageDoc = {
  title: string;
  slug: string;
  status: "draft" | "published";
  mode: "builder" | "html";
  blocks: unknown[];
  html: string;
  headCode: string;
  bodyCode: string;
  metaTitle: string;
  metaDescription: string;
  ogImage: string;
  theme: "light" | "dark";
  accent: string;
  noindex: boolean;
  views: number;
  createdAt: Date;
  updatedAt: Date;
};

const LandingPageSchema = new Schema<LandingPageDoc>(
  {
    title: { type: String, default: "", trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, index: true, trim: true, maxlength: 80 },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    mode: { type: String, enum: ["builder", "html"], default: "builder" },
    blocks: { type: Schema.Types.Mixed, default: [] },
    html: { type: String, default: "" },
    headCode: { type: String, default: "" },
    bodyCode: { type: String, default: "" },
    metaTitle: { type: String, default: "", maxlength: 160 },
    metaDescription: { type: String, default: "", maxlength: 320 },
    ogImage: { type: String, default: "", maxlength: 600 },
    theme: { type: String, enum: ["light", "dark"], default: "light" },
    accent: { type: String, default: "#4f46e5", maxlength: 20 },
    noindex: { type: Boolean, default: false },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

LandingPageSchema.index({ updatedAt: -1 });

export const LandingPage: Model<LandingPageDoc> =
  (models.LandingPage as Model<LandingPageDoc>) ||
  model<LandingPageDoc>("LandingPage", LandingPageSchema);

export type PageImageDoc = {
  fileName: string;
  contentType: string;
  size: number;
  data: Buffer;
  createdAt: Date;
  updatedAt: Date;
};

const PageImageSchema = new Schema<PageImageDoc>(
  {
    fileName: { type: String, default: "image", maxlength: 160 },
    contentType: { type: String, required: true, maxlength: 80 },
    size: { type: Number, default: 0 },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

export const PageImage: Model<PageImageDoc> =
  (models.PageImage as Model<PageImageDoc>) || model<PageImageDoc>("PageImage", PageImageSchema);

export type ToolAccessDoc = {
  key: string;
  access: Record<string, string[]>;
  createdAt: Date;
  updatedAt: Date;
};

const ToolAccessSchema = new Schema<ToolAccessDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    access: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export type ToolExportDoc = {
  key: string;
  /** Tool slug → who may save its output (PDF, image, print). */
  rules: Record<string, { guest: boolean; free: boolean }>;
  createdAt: Date;
  updatedAt: Date;
};

const ToolExportSchema = new Schema<ToolExportDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    rules: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const ToolAccess: Model<ToolAccessDoc> =
  (models.ToolAccess as Model<ToolAccessDoc>) || model<ToolAccessDoc>("ToolAccess", ToolAccessSchema);

export const ToolExport: Model<ToolExportDoc> =
  (models.ToolExport as Model<ToolExportDoc>) || model<ToolExportDoc>("ToolExport", ToolExportSchema);

export type NeonShiftBoardDoc = {
  slug: string;
  name: string;
  /** COLS * ROWS characters, row by row: "1" is wall, "0" is floor. */
  walls: string;
  start: { x: number; y: number };
  terminal: { x: number; y: number };
  powerCores: { x: number; y: number }[];
  boss: boolean;
  background: string;
  note: string;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const NeonShiftBoardSchema = new Schema<NeonShiftBoardDoc>(
  {
    slug: { type: String, required: true, unique: true, index: true, maxlength: 60 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    walls: { type: String, required: true, maxlength: 600 },
    start: { type: Schema.Types.Mixed, default: { x: 11, y: 17 } },
    terminal: { type: Schema.Types.Mixed, default: { x: 11, y: 1 } },
    powerCores: { type: Schema.Types.Mixed, default: [] },
    boss: { type: Boolean, default: false },
    background: { type: String, default: "", maxlength: 600 },
    note: { type: String, default: "", maxlength: 300 },
    published: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const NeonShiftBoard: Model<NeonShiftBoardDoc> =
  (models.NeonShiftBoard as Model<NeonShiftBoardDoc>) ||
  model<NeonShiftBoardDoc>("NeonShiftBoard", NeonShiftBoardSchema);

export type NeonShiftSettingDoc = {
  key: string;
  background: string;
  createdAt: Date;
  updatedAt: Date;
};

const NeonShiftSettingSchema = new Schema<NeonShiftSettingDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    background: { type: String, default: "", maxlength: 600 },
  },
  { timestamps: true }
);

export const NeonShiftSetting: Model<NeonShiftSettingDoc> =
  (models.NeonShiftSetting as Model<NeonShiftSettingDoc>) ||
  model<NeonShiftSettingDoc>("NeonShiftSetting", NeonShiftSettingSchema);

export type SearchLogDoc = {
  /** The search text, lowercased and trimmed. */
  query: string;
  /** How many tools the search returned. */
  results: number;
  createdAt: Date;
};

const SearchLogSchema = new Schema<SearchLogDoc>(
  {
    query: { type: String, required: true, lowercase: true, trim: true, maxlength: 120, index: true },
    results: { type: Number, default: 0 },
  },
  { timestamps: true }
);

SearchLogSchema.index({ query: 1, createdAt: -1 });

export const SearchLog: Model<SearchLogDoc> =
  (models.SearchLog as Model<SearchLogDoc>) || model<SearchLogDoc>("SearchLog", SearchLogSchema);

export type ReelSignalSaveDoc = {
  userEmail: string;
  kind: "video" | "channel";
  youtubeId: string;
  title: string;
  subtitle: string;
  thumbnail: string;
  createdAt: Date;
};

const ReelSignalSaveSchema = new Schema<ReelSignalSaveDoc>(
  {
    userEmail: { type: String, required: true, lowercase: true, index: true },
    kind: { type: String, enum: ["video", "channel"], required: true },
    youtubeId: { type: String, required: true },
    title: { type: String, required: true, maxlength: 300 },
    subtitle: { type: String, default: "", maxlength: 300 },
    thumbnail: { type: String, default: "", maxlength: 1000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ReelSignalSaveSchema.index({ userEmail: 1, kind: 1, youtubeId: 1 }, { unique: true });

export const ReelSignalSave: Model<ReelSignalSaveDoc> =
  (models.ReelSignalSave as Model<ReelSignalSaveDoc>) || model<ReelSignalSaveDoc>("ReelSignalSave", ReelSignalSaveSchema);

export type UserApiKeyDoc = {
  userEmail: string;
  provider: string;
  keyCipher: string;
  lastFour: string;
  createdAt: Date;
  updatedAt: Date;
};

const UserApiKeySchema = new Schema<UserApiKeyDoc>(
  {
    userEmail: { type: String, required: true, lowercase: true, index: true },
    provider: { type: String, required: true, maxlength: 40 },
    keyCipher: { type: String, required: true },
    lastFour: { type: String, default: "", maxlength: 8 },
  },
  { timestamps: true }
);

UserApiKeySchema.index({ userEmail: 1, provider: 1 }, { unique: true });

export const UserApiKey: Model<UserApiKeyDoc> =
  (models.UserApiKey as Model<UserApiKeyDoc>) || model<UserApiKeyDoc>("UserApiKey", UserApiKeySchema);

export type ReelSignalProjectItem = {
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  thumbnail: string;
  publishedAt: string;
  durationSeconds: number;
  views: number;
  likes: number;
  comments: number;
  tags: string[];
  description: string;
};

export type ReelSignalProjectChannel = {
  channelId: string;
  title: string;
  thumbnail: string;
  subscribers: number;
  videos: number;
  views: number;
  description: string;
};

export type ReelSignalProjectKeyword = {
  key: string;
  keyword: string;
  videos: number;
  views: number;
};

export type ReelSignalProjectComment = {
  key: string;
  videoId: string;
  videoTitle: string;
  author: string;
  text: string;
  likes: number;
  publishedAt: string;
};

export type ReelSignalProjectDoc = {
  userEmail: string;
  title: string;
  goal: string;
  notes: string;
  items: ReelSignalProjectItem[];
  channels: ReelSignalProjectChannel[];
  keywords: ReelSignalProjectKeyword[];
  comments: ReelSignalProjectComment[];
  result: string;
  resultProvider: string;
  resultAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const ReelSignalProjectItemSchema = new Schema<ReelSignalProjectItem>(
  {
    videoId: { type: String, required: true },
    title: { type: String, required: true, maxlength: 300 },
    channelId: { type: String, default: "", maxlength: 60 },
    channelTitle: { type: String, default: "", maxlength: 300 },
    thumbnail: { type: String, default: "", maxlength: 1000 },
    publishedAt: { type: String, default: "" },
    durationSeconds: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    comments: { type: Number, default: 0 },
    tags: { type: [String], default: [] },
    description: { type: String, default: "", maxlength: 20000 },
  },
  { _id: false }
);

const ReelSignalProjectChannelSchema = new Schema<ReelSignalProjectChannel>(
  {
    channelId: { type: String, required: true },
    title: { type: String, required: true, maxlength: 300 },
    thumbnail: { type: String, default: "", maxlength: 1000 },
    subscribers: { type: Number, default: 0 },
    videos: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    description: { type: String, default: "", maxlength: 20000 },
  },
  { _id: false }
);

const ReelSignalProjectKeywordSchema = new Schema<ReelSignalProjectKeyword>(
  {
    key: { type: String, required: true },
    keyword: { type: String, required: true, maxlength: 120 },
    videos: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
  },
  { _id: false }
);

const ReelSignalProjectCommentSchema = new Schema<ReelSignalProjectComment>(
  {
    key: { type: String, required: true },
    videoId: { type: String, required: true },
    videoTitle: { type: String, default: "", maxlength: 300 },
    author: { type: String, default: "", maxlength: 200 },
    text: { type: String, required: true, maxlength: 2000 },
    likes: { type: Number, default: 0 },
    publishedAt: { type: String, default: "" },
  },
  { _id: false }
);

const ReelSignalProjectSchema = new Schema<ReelSignalProjectDoc>(
  {
    userEmail: { type: String, required: true, lowercase: true, index: true },
    title: { type: String, required: true, maxlength: 120 },
    goal: { type: String, default: "", maxlength: 500 },
    notes: { type: String, default: "", maxlength: 2000 },
    items: { type: [ReelSignalProjectItemSchema], default: [] },
    channels: { type: [ReelSignalProjectChannelSchema], default: [] },
    keywords: { type: [ReelSignalProjectKeywordSchema], default: [] },
    comments: { type: [ReelSignalProjectCommentSchema], default: [] },
    result: { type: String, default: "" },
    resultProvider: { type: String, default: "", maxlength: 40 },
    resultAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ReelSignalProjectSchema.index({ userEmail: 1, updatedAt: -1 });

export type ToolSaveDoc = {
  userId: string;
  slug: string;
  /** One JSON document per user and tool. The tool validates it on load. */
  data: unknown;
  createdAt: Date;
  updatedAt: Date;
};

const ToolSaveSchema = new Schema<ToolSaveDoc>(
  {
    userId: { type: String, required: true, index: true },
    slug: { type: String, required: true, maxlength: 60 },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

ToolSaveSchema.index({ userId: 1, slug: 1 }, { unique: true });

export const ToolSave: Model<ToolSaveDoc> =
  (models.ToolSave as Model<ToolSaveDoc>) || model<ToolSaveDoc>("ToolSave", ToolSaveSchema);

export const ReelSignalProject: Model<ReelSignalProjectDoc> =
  (models.ReelSignalProject as Model<ReelSignalProjectDoc>) ||
  model<ReelSignalProjectDoc>("ReelSignalProject", ReelSignalProjectSchema);

export type PlayerGameRecord = {
  played: number;
  won: number;
  /** Drawn games. They are played, but they are neither wins nor losses. */
  drawn: number;
  bestTimeMs: number | null;
  bestMoves: number | null;
  /** The best 2048 score. Null for the other games. */
  bestScore: number | null;
  /** The highest 2048 tile, such as 1024. Null for the other games. */
  bestTile: number | null;
  /** Wins in a row in this game. */
  streak: number;
  bestStreak: number;
};

export type PlayerStreak = {
  current: number;
  best: number;
  /** The last Eastern date that counted, or "". */
  lastDay: string;
};

export type PlayerStatsDoc = {
  userId: string;
  /** The display name from the last action, so a league can show it. */
  name: string;
  /** Eastern dates with at least one action, oldest first. */
  days: string[];
  /** Tool addresses used on this account. */
  tools: string[];
  /** One record per game, keyed by the game name. */
  games: Record<string, PlayerGameRecord>;
  /** Chess wins against the Hard computer, kept apart from the win count. */
  chessHardWins: number;
  /** Chess wins against another person. */
  chessPeopleWins: number;
  streak: PlayerStreak;
  nightOwl: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const PlayerStreakSchema = new Schema<PlayerStreak>(
  {
    current: { type: Number, default: 0, min: 0 },
    best: { type: Number, default: 0, min: 0 },
    lastDay: { type: String, default: "", maxlength: 10 },
  },
  { _id: false }
);

const PlayerStatsSchema = new Schema<PlayerStatsDoc>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: "", maxlength: 80 },
    days: { type: [String], default: [] },
    tools: { type: [String], default: [] },
    games: { type: Schema.Types.Mixed, default: {} },
    chessHardWins: { type: Number, default: 0, min: 0 },
    chessPeopleWins: { type: Number, default: 0, min: 0 },
    streak: { type: PlayerStreakSchema, default: () => ({ current: 0, best: 0, lastDay: "" }) },
    nightOwl: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export type RoomGameName = "chess" | "checkers" | "battleship" | "connect4" | "hustle";

export type PlayGameDoc = {
  /** Short code in the room address, such as "k7m2pq". */
  code: string;
  /** The game name: chess, checkers, battleship or Connect Four. */
  game: RoomGameName;
  /** The battleship variant, or "" for the other games. */
  variant: string;
  /** Game data for checkers, battleship and Connect Four. Chess keeps its position in fen. */
  state: unknown;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  /** The studio-cast character each seat plays as, or empty. */
  hostCharacter: string;
  guestCharacter: string;
  /** The nine character ids on the board, saved when the room opens. */
  cast: string[];
  /** True for a private game: the guest seat is the computer. */
  bot: boolean;
  /** How hard the computer plays: easy, normal or hard. */
  level: string;
  /** The host picks a side, and the guest gets the other one. */
  hostColour: "w" | "b";
  status: "waiting" | "playing" | "finished";
  /** The current position. The server is the only writer. */
  fen: string;
  moves: { from: number; to: number; promotion: string; label: string; by: string }[];
  turn: "w" | "b";
  /** Empty until the game ends. */
  winnerId: string;
  /** "You win", "Draw by agreement" and other plain lines. */
  result: string;
  /** The player who offered a draw, or "". */
  drawOfferBy: string;
  /** The player who asked for a rematch, or "". */
  rematchBy: string;
  /** One short line for the room, such as "Draw declined." */
  notice: string;
  startedAt: Date | null;
  endedAt: Date | null;
  /** True once both players' records have the result. */
  recorded: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const PlayGameSchema = new Schema<PlayGameDoc>(
  {
    code: { type: String, required: true, unique: true, index: true, maxlength: 12 },
    game: {
      type: String,
      enum: ["chess", "checkers", "battleship", "connect4", "hustle"],
      default: "chess",
    },
    variant: { type: String, default: "", maxlength: 20 },
    state: { type: Schema.Types.Mixed, default: null },
    hostId: { type: String, required: true, index: true },
    hostName: { type: String, default: "", maxlength: 80 },
    guestId: { type: String, default: "", index: true },
    guestName: { type: String, default: "", maxlength: 80 },
    hostCharacter: { type: String, default: "", maxlength: 40 },
    guestCharacter: { type: String, default: "", maxlength: 40 },
    cast: { type: [String], default: [] },
    bot: { type: Boolean, default: false },
    level: { type: String, enum: ["easy", "normal", "hard"], default: "normal" },
    hostColour: { type: String, enum: ["w", "b"], default: "w" },
    status: { type: String, enum: ["waiting", "playing", "finished"], default: "waiting", index: true },
    fen: { type: String, default: "", maxlength: 120 },
    moves: { type: Schema.Types.Mixed, default: [] },
    turn: { type: String, enum: ["w", "b"], default: "w" },
    winnerId: { type: String, default: "" },
    result: { type: String, default: "", maxlength: 80 },
    drawOfferBy: { type: String, default: "" },
    rematchBy: { type: String, default: "" },
    notice: { type: String, default: "", maxlength: 120 },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    recorded: { type: Boolean, default: false },
  },
  { timestamps: true }
);

PlayGameSchema.index({ status: 1, createdAt: -1 });

export const PlayGame: Model<PlayGameDoc> =
  (models.PlayGame as Model<PlayGameDoc>) || model<PlayGameDoc>("PlayGame", PlayGameSchema);

export type PlayMessageDoc = {
  gameId: string;
  userId: string;
  name: string;
  text: string;
  createdAt: Date;
};

const PlayMessageSchema = new Schema<PlayMessageDoc>(
  {
    gameId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    name: { type: String, default: "", maxlength: 80 },
    text: { type: String, required: true, maxlength: 300 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

PlayMessageSchema.index({ gameId: 1, createdAt: -1 });

export const PlayMessage: Model<PlayMessageDoc> =
  (models.PlayMessage as Model<PlayMessageDoc>) ||
  model<PlayMessageDoc>("PlayMessage", PlayMessageSchema);

export const PlayerStats: Model<PlayerStatsDoc> =
  (models.PlayerStats as Model<PlayerStatsDoc>) ||
  model<PlayerStatsDoc>("PlayerStats", PlayerStatsSchema);

export type BadgeAwardDoc = {
  userId: string;
  badgeId: string;
  createdAt: Date;
};

const BadgeAwardSchema = new Schema<BadgeAwardDoc>(
  {
    userId: { type: String, required: true, index: true },
    badgeId: { type: String, required: true, maxlength: 40 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

BadgeAwardSchema.index({ userId: 1, badgeId: 1 }, { unique: true });

export const BadgeAward: Model<BadgeAwardDoc> =
  (models.BadgeAward as Model<BadgeAwardDoc>) ||
  model<BadgeAwardDoc>("BadgeAward", BadgeAwardSchema);

export type ChallengeEntryDoc = {
  userId: string;
  challengeId: string;
  /** Monday of the week, YYYY-MM-DD (Eastern). */
  week: string;
  /** Days marked done in that week, YYYY-MM-DD (Eastern). */
  days: string[];
  createdAt: Date;
  updatedAt: Date;
};

const ChallengeEntrySchema = new Schema<ChallengeEntryDoc>(
  {
    userId: { type: String, required: true },
    challengeId: { type: String, required: true, maxlength: 60 },
    week: { type: String, required: true, maxlength: 10 },
    days: { type: [String], default: [] },
  },
  { timestamps: true }
);

ChallengeEntrySchema.index({ userId: 1, challengeId: 1, week: 1 }, { unique: true });
ChallengeEntrySchema.index({ week: 1 });

export const ChallengeEntry: Model<ChallengeEntryDoc> =
  (models.ChallengeEntry as Model<ChallengeEntryDoc>) ||
  model<ChallengeEntryDoc>("ChallengeEntry", ChallengeEntrySchema);

export type DailyResultDoc = {
  userId: string;
  /** The name to show on the board. */
  name: string;
  /** Eastern date, YYYY-MM-DD. */
  day: string;
  /** "word-guess" or a card game name. */
  game: string;
  won: boolean;
  moves: number;
  timeMs: number;
  /** Guesses used, for the word game. */
  attempts: number;
  createdAt: Date;
};

const DailyResultSchema = new Schema<DailyResultDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, default: "", maxlength: 80 },
    day: { type: String, required: true, maxlength: 10, index: true },
    game: { type: String, required: true, maxlength: 30, index: true },
    won: { type: Boolean, default: false },
    moves: { type: Number, default: 0, min: 0 },
    timeMs: { type: Number, default: 0, min: 0 },
    attempts: { type: Number, default: 0, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

DailyResultSchema.index({ userId: 1, day: 1, game: 1 }, { unique: true });
DailyResultSchema.index({ day: 1, game: 1, won: -1, attempts: 1, timeMs: 1 });

export const DailyResult: Model<DailyResultDoc> =
  (models.DailyResult as Model<DailyResultDoc>) ||
  model<DailyResultDoc>("DailyResult", DailyResultSchema);

export type FluxballScoreDoc = {
  userId: string;
  name: string;
  mode: "daily" | "endless";
  /** Eastern day for Daily Challenge; "all" for the Endless board. */
  day: string;
  score: number;
  round: number;
  tableId: string;
  createdAt: Date;
};

const FluxballScoreSchema = new Schema<FluxballScoreDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, default: "", maxlength: 80 },
    mode: { type: String, required: true, maxlength: 16 },
    day: { type: String, required: true, maxlength: 10 },
    score: { type: Number, default: 0, min: 0 },
    round: { type: Number, default: 1, min: 1 },
    tableId: { type: String, default: "", maxlength: 30 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

FluxballScoreSchema.index({ userId: 1, mode: 1, day: 1 }, { unique: true });
FluxballScoreSchema.index({ mode: 1, day: 1, score: -1, round: -1 });

export const FluxballScore: Model<FluxballScoreDoc> =
  (models.FluxballScore as Model<FluxballScoreDoc>) ||
  model<FluxballScoreDoc>("FluxballScore", FluxballScoreSchema);

export type SpaceDefenderScoreDoc = {
  userId: string;
  name: string;
  mode: "daily" | "endless";
  /** Eastern day for the Daily Challenge; "all" for the Endless board. */
  day: string;
  score: number;
  wave: number;
  createdAt: Date;
};

const SpaceDefenderScoreSchema = new Schema<SpaceDefenderScoreDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, default: "", maxlength: 80 },
    mode: { type: String, required: true, maxlength: 16 },
    day: { type: String, required: true, maxlength: 10 },
    score: { type: Number, default: 0, min: 0 },
    wave: { type: Number, default: 1, min: 1 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

SpaceDefenderScoreSchema.index({ userId: 1, mode: 1, day: 1 }, { unique: true });
SpaceDefenderScoreSchema.index({ mode: 1, day: 1, score: -1, wave: -1 });

export const SpaceDefenderScore: Model<SpaceDefenderScoreDoc> =
  (models.SpaceDefenderScore as Model<SpaceDefenderScoreDoc>) ||
  model<SpaceDefenderScoreDoc>("SpaceDefenderScore", SpaceDefenderScoreSchema);

export type MazeRunnerXScoreDoc = {
  userId: string;
  name: string;
  mode: "daily" | "endless";
  /** Eastern day for the Daily Maze; "all" for the Endless board. */
  day: string;
  score: number;
  /** Finish time in milliseconds. Ranks the Daily board (lowest first). */
  timeMs: number;
  /** Mazes escaped in the run. Breaks ties on the Endless board. */
  maze: number;
  createdAt: Date;
};

const MazeRunnerXScoreSchema = new Schema<MazeRunnerXScoreDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, default: "", maxlength: 80 },
    mode: { type: String, required: true, maxlength: 16 },
    day: { type: String, required: true, maxlength: 10 },
    score: { type: Number, default: 0, min: 0 },
    timeMs: { type: Number, default: 0, min: 0 },
    maze: { type: Number, default: 1, min: 1 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

MazeRunnerXScoreSchema.index({ userId: 1, mode: 1, day: 1 }, { unique: true });
MazeRunnerXScoreSchema.index({ mode: 1, day: 1, timeMs: 1, score: -1 });
MazeRunnerXScoreSchema.index({ mode: 1, day: 1, score: -1, maze: -1 });

export const MazeRunnerXScore: Model<MazeRunnerXScoreDoc> =
  (models.MazeRunnerXScore as Model<MazeRunnerXScoreDoc>) ||
  model<MazeRunnerXScoreDoc>("MazeRunnerXScore", MazeRunnerXScoreSchema);

export type DiceBingoRoomDoc = {
  /** Short code in the room link, such as "k7m2pq". */
  code: string;
  /** The full game state. The server is the only writer. */
  state: unknown;
  status: "lobby" | "playing" | "finished";
  createdAt: Date;
  updatedAt: Date;
};

const DiceBingoRoomSchema = new Schema<DiceBingoRoomDoc>(
  {
    code: { type: String, required: true, unique: true, index: true, maxlength: 12 },
    state: { type: Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ["lobby", "playing", "finished"],
      default: "lobby",
      index: true,
    },
  },
  { timestamps: true }
);

DiceBingoRoomSchema.index({ status: 1, updatedAt: -1 });
/* Rooms that nobody touched for 7 days are removed, so old rooms do not pile up. */
DiceBingoRoomSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 7 });

export const DiceBingoRoom: Model<DiceBingoRoomDoc> =
  (models.DiceBingoRoom as Model<DiceBingoRoomDoc>) ||
  model<DiceBingoRoomDoc>("DiceBingoRoom", DiceBingoRoomSchema);

export type DiceBingoProgressDoc = {
  /** The signed-in account that owns this progress. */
  userId: string;
  /** Games won on this account. Every 5 wins opens a new set of dice. */
  wins: number;
  /** The chosen dice style id. */
  dice: string;
  /** The chosen card theme id. */
  theme: string;
  /** Wins in online rooms, including matches and tournaments. */
  onlineWins: number;
  /** Best of 3 matches won. */
  matchWins: number;
  /** Tournaments won. */
  tournamentWins: number;
  /** Date key of the last daily challenge try. */
  dailyPlayed: string;
  /** Date key of the last daily challenge win. */
  dailyWon: string;
  /** Days won in a row in the daily challenge. */
  dailyRun: number;
  /** The token of the last browser merge, so browser wins are added only once. */
  lastMergeToken: string;
  createdAt: Date;
  updatedAt: Date;
};

const DiceBingoProgressSchema = new Schema<DiceBingoProgressDoc>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    wins: { type: Number, default: 0, min: 0 },
    dice: { type: String, default: "classic", maxlength: 24 },
    theme: { type: String, default: "classic", maxlength: 24 },
    onlineWins: { type: Number, default: 0, min: 0 },
    matchWins: { type: Number, default: 0, min: 0 },
    tournamentWins: { type: Number, default: 0, min: 0 },
    dailyPlayed: { type: String, default: "", maxlength: 10 },
    dailyWon: { type: String, default: "", maxlength: 10 },
    dailyRun: { type: Number, default: 0, min: 0 },
    lastMergeToken: { type: String, default: "", maxlength: 80 },
  },
  { timestamps: true }
);

export const DiceBingoProgress: Model<DiceBingoProgressDoc> =
  (models.DiceBingoProgress as Model<DiceBingoProgressDoc>) ||
  model<DiceBingoProgressDoc>("DiceBingoProgress", DiceBingoProgressSchema);

export type BizBoxOverrideDoc = {
  /** Calendar day number, 1 to 365. */
  day: number;
  /** Admin-edited text per calendar ("niche" or "plr"), keyed by editable field name. */
  calendars: Record<string, Record<string, string>>;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const BizBoxOverrideSchema = new Schema<BizBoxOverrideDoc>(
  {
    day: { type: Number, required: true, unique: true, index: true },
    calendars: { type: Schema.Types.Mixed, default: {} },
    updatedBy: { type: String, default: "", maxlength: 200 },
  },
  { timestamps: true }
);

export const BizBoxOverride: Model<BizBoxOverrideDoc> =
  (models.BizBoxOverride as Model<BizBoxOverrideDoc>) ||
  model<BizBoxOverrideDoc>("BizBoxOverride", BizBoxOverrideSchema);

export type BizBoxFileDoc = {
  day: number;
  /** Calendar that owns this file: "niche" or "plr". */
  calendar: "niche" | "plr";
  name: string;
  mime: string;
  size: number;
  /** pdf, video, image, audio, doc, sheet or other. */
  kind: string;
  /** The group shown on the box page, such as "Workbook and worksheets". */
  section: string;
  description: string;
  /** GridFS file id inside the private "bizboxFiles" bucket. */
  gridId: string;
  uploadedBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const BizBoxFileSchema = new Schema<BizBoxFileDoc>(
  {
    day: { type: Number, required: true, index: true },
    calendar: { type: String, enum: ["niche", "plr"], default: "niche", index: true },
    name: { type: String, required: true, maxlength: 200 },
    mime: { type: String, default: "application/octet-stream", maxlength: 120 },
    size: { type: Number, default: 0, min: 0 },
    kind: { type: String, default: "other", maxlength: 20 },
    section: { type: String, default: "Other", maxlength: 60 },
    description: { type: String, default: "", maxlength: 400 },
    gridId: { type: String, required: true, maxlength: 80 },
    uploadedBy: { type: String, default: "", maxlength: 200 },
  },
  { timestamps: true }
);

BizBoxFileSchema.index({ calendar: 1, day: 1, createdAt: 1 });

export const BizBoxFile: Model<BizBoxFileDoc> =
  (models.BizBoxFile as Model<BizBoxFileDoc>) || model<BizBoxFileDoc>("BizBoxFile", BizBoxFileSchema);

export type BizBoxSettingDoc = {
  key: string;
  /** Date key of day 1, YYYY-MM-DD. */
  startDate: string;
  minPlan: PlanId;
  /** Calendar that fills the 365 days: "plr" (curated best niches) or "niche". */
  calendar: "niche" | "plr";
  createdAt: Date;
  updatedAt: Date;
};

const BizBoxSettingSchema = new Schema<BizBoxSettingDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    startDate: { type: String, default: "2027-01-01", maxlength: 10 },
    minPlan: { type: String, enum: PLAN_IDS, default: "pro" },
    calendar: { type: String, enum: ["niche", "plr"], default: "plr" },
  },
  { timestamps: true }
);

export const BizBoxSetting: Model<BizBoxSettingDoc> =
  (models.BizBoxSetting as Model<BizBoxSettingDoc>) ||
  model<BizBoxSettingDoc>("BizBoxSetting", BizBoxSettingSchema);
