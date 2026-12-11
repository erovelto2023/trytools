import { Schema, model, models, type Model } from "mongoose";
import { PLAN_IDS, type PlanId, type PlanStatus } from "./plans";
import type { AdPlacement } from "./ad-constants";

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
  /** Profile photo as a small data URL, or an https address. */
  avatar: string;
  bio: string;
  location: string;
  website: string;
  company: string;
  phone: string;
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
    avatar: { type: String, default: "", maxlength: 300000 },
    bio: { type: String, default: "", maxlength: 500 },
    location: { type: String, default: "", maxlength: 80 },
    website: { type: String, default: "", maxlength: 200 },
    company: { type: String, default: "", maxlength: 80 },
    phone: { type: String, default: "", maxlength: 40 },
  },
  { timestamps: true }
);

export type PostDoc = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  author: string;
  tags: string[];
  published: boolean;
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
    affiliateId: { type: String, default: null },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type AffiliatePlacement = "floating" | "inline" | "both";

export type AffiliateDoc = {
  name: string;
  url: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  placement: AffiliatePlacement;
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
    description: { type: String, default: "", maxlength: 300 },
    imageUrl: { type: String, default: "" },
    ctaText: { type: String, default: "Learn more" },
    placement: { type: String, enum: ["floating", "inline", "both"], default: "both" },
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
