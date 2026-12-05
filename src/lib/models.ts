import { Schema, model, models, type Model } from "mongoose";
import { PLAN_IDS, type PlanId, type PlanStatus } from "./plans";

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

export const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) || model<UserDoc>("User", UserSchema);

export const ToolRequest: Model<ToolRequestDoc> =
  (models.ToolRequest as Model<ToolRequestDoc>) ||
  model<ToolRequestDoc>("ToolRequest", ToolRequestSchema);

export const Post: Model<PostDoc> =
  (models.Post as Model<PostDoc>) || model<PostDoc>("Post", PostSchema);

export const Affiliate: Model<AffiliateDoc> =
  (models.Affiliate as Model<AffiliateDoc>) || model<AffiliateDoc>("Affiliate", AffiliateSchema);

export const BillingEvent: Model<BillingEventDoc> =
  (models.BillingEvent as Model<BillingEventDoc>) ||
  model<BillingEventDoc>("BillingEvent", BillingEventSchema);
