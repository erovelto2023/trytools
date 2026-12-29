import { Schema, model, models, type Model, type Types } from "mongoose";
import type { SalesSection } from "./core";

/**
 * MongoDB models for the digital marketplace.
 * Collections are separate from the core TryTools models; users come from the
 * existing User model (no new login system).
 */

/**
 * Returns the compiled model. In development the Mongoose model cache survives
 * hot reloads, so replace a cached model when its schema gained new fields.
 */
function modelWithSchema<T>(name: string, schema: Schema<T>): Model<T> {
  const existing = models[name] as Model<T> | undefined;
  if (existing && Object.keys(schema.paths).every((path) => existing.schema.path(path))) {
    return existing;
  }
  if (existing) delete (models as Record<string, unknown>)[name];
  return model<T>(name, schema);
}

export type MarketplaceCategoryDoc = {
  name: string;
  slug: string;
  description: string;
  image: string;
  icon: string;
  parentId: Types.ObjectId | null;
  order: number;
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceCategorySchema = new Schema<MarketplaceCategoryDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, index: true, trim: true, maxlength: 90 },
    description: { type: String, default: "", maxlength: 1000 },
    image: { type: String, default: "", maxlength: 600 },
    icon: { type: String, default: "", maxlength: 40 },
    parentId: { type: Schema.Types.ObjectId, ref: "MarketplaceCategory", default: null, index: true },
    order: { type: Number, default: 0, index: true },
    featured: { type: Boolean, default: false },
    seoTitle: { type: String, default: "", maxlength: 180 },
    seoDescription: { type: String, default: "", maxlength: 320 },
  },
  { timestamps: true }
);

export const MarketplaceCategory: Model<MarketplaceCategoryDoc> =
  (models.MarketplaceCategory as Model<MarketplaceCategoryDoc>) ||
  model<MarketplaceCategoryDoc>("MarketplaceCategory", MarketplaceCategorySchema);

export type MarketplaceProductFileDoc = {
  productId: Types.ObjectId;
  filename: string;
  mimeType: string;
  size: number;
  /** GridFS file id inside the private "marketplaceFiles" bucket. */
  gridId: Types.ObjectId;
  version: string;
  downloadable: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceProductFileSchema = new Schema<MarketplaceProductFileDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "MarketplaceProduct", required: true, index: true },
    filename: { type: String, required: true, maxlength: 240 },
    mimeType: { type: String, default: "application/octet-stream", maxlength: 120 },
    size: { type: Number, default: 0 },
    gridId: { type: Schema.Types.ObjectId, required: true },
    version: { type: String, default: "1.0", maxlength: 30 },
    downloadable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const MarketplaceProductFile: Model<MarketplaceProductFileDoc> =
  (models.MarketplaceProductFile as Model<MarketplaceProductFileDoc>) ||
  model<MarketplaceProductFileDoc>("MarketplaceProductFile", MarketplaceProductFileSchema);

export type MarketplaceProductDoc = {
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  mainImage: string;
  gallery: string[];
  previewImages: string[];
  categoryIds: Types.ObjectId[];
  primaryCategoryId: Types.ObjectId | null;
  tags: string[];
  keywords: string[];
  productType: string;
  sku: string;
  priceCents: number;
  salePriceCents: number | null;
  currency: string;
  featured: boolean;
  bestseller: boolean;
  visibility: "public" | "restricted";
  status: "draft" | "published" | "scheduled" | "archived";
  publishedAt: Date | null;
  vendor: string;
  salesMode: "internal" | "external";
  externalUrl: string;
  externalDeliveryUrl: string;
  /** ScalePay product ID (optional): sales of this ID on ScalePay fulfil this product automatically. */
  scaleProductId: string;
  /** ScalePay hosted checkout link buyers are sent to. */
  scaleCheckoutUrl: string;
  /** Campaign ID from the ScalePay checkout link / embed code (matched against ScalePay sale events). */
  scaleCampaignId: string;
  scaleFlowId: string;
  scaleCardId: string;
  /** How the Buy button is shown: opens the ScalePay checkout ("button") or shows it inline ("embed"). */
  scaleDisplay: "button" | "embed";
  /** Optional short note shown on ScalePay order confirmation and My Purchases. */
  scaleNote: string;
  downloadLimit: number; // 0 = unlimited
  accessDays: number; // 0 = lifetime
  bundleProductIds: Types.ObjectId[];
  salesSections: SalesSection[];
  seoTitle: string;
  seoDescription: string;
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  viewCount: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceProductSchema = new Schema<MarketplaceProductDoc>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, index: true, trim: true, maxlength: 110 },
    shortDescription: { type: String, default: "", maxlength: 320 },
    description: { type: String, default: "" },
    mainImage: { type: String, default: "", maxlength: 600 },
    gallery: { type: [String], default: [] },
    previewImages: { type: [String], default: [] },
    categoryIds: { type: [Schema.Types.ObjectId], ref: "MarketplaceCategory", default: [], index: true },
    primaryCategoryId: { type: Schema.Types.ObjectId, ref: "MarketplaceCategory", default: null },
    tags: { type: [String], default: [], index: true },
    keywords: { type: [String], default: [] },
    productType: { type: String, default: "ebook", index: true },
    sku: { type: String, default: "", maxlength: 80 },
    priceCents: { type: Number, default: 0, min: 0 },
    salePriceCents: { type: Number, default: null, min: 0 },
    currency: { type: String, default: "USD", maxlength: 3 },
    featured: { type: Boolean, default: false, index: true },
    bestseller: { type: Boolean, default: false, index: true },
    visibility: { type: String, enum: ["public", "restricted"], default: "public" },
    status: { type: String, enum: ["draft", "published", "scheduled", "archived"], default: "draft", index: true },
    publishedAt: { type: Date, default: null, index: true },
    vendor: { type: String, default: "TryTools", maxlength: 120, index: true },
    salesMode: { type: String, enum: ["internal", "external"], default: "internal" },
    externalUrl: { type: String, default: "", maxlength: 600 },
    externalDeliveryUrl: { type: String, default: "", maxlength: 600 },
    scaleProductId: { type: String, default: "", maxlength: 200 },
    scaleCheckoutUrl: { type: String, default: "", maxlength: 600 },
    scaleCampaignId: { type: String, default: "", maxlength: 200 },
    scaleFlowId: { type: String, default: "", maxlength: 200 },
    scaleCardId: { type: String, default: "", maxlength: 200 },
    scaleDisplay: { type: String, enum: ["button", "embed"], default: "button" },
    scaleNote: { type: String, default: "", maxlength: 300 },
    downloadLimit: { type: Number, default: 0, min: 0, max: 100000 },
    accessDays: { type: Number, default: 0, min: 0, max: 36500 },
    bundleProductIds: { type: [Schema.Types.ObjectId], ref: "MarketplaceProduct", default: [] },
    salesSections: { type: Schema.Types.Mixed, default: [] },
    seoTitle: { type: String, default: "", maxlength: 180 },
    seoDescription: { type: String, default: "", maxlength: 320 },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    salesCount: { type: Number, default: 0, min: 0 },
    viewCount: { type: Number, default: 0, min: 0 },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

MarketplaceProductSchema.index({ status: 1, deletedAt: 1, featured: 1, salesCount: -1 });
MarketplaceProductSchema.index({ status: 1, deletedAt: 1, priceCents: 1 });
MarketplaceProductSchema.index({ title: "text", shortDescription: "text", tags: "text", keywords: "text", vendor: "text" });
MarketplaceProductSchema.index({ scaleProductId: 1 });
MarketplaceProductSchema.index({ scaleCampaignId: 1 });
MarketplaceProductSchema.index({ scaleCardId: 1 });

export const MarketplaceProduct: Model<MarketplaceProductDoc> = modelWithSchema<MarketplaceProductDoc>("MarketplaceProduct", MarketplaceProductSchema);

export type MarketplaceSalesTemplateDoc = {
  name: string;
  sections: SalesSection[];
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceSalesTemplateSchema = new Schema<MarketplaceSalesTemplateDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    sections: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);

export const MarketplaceSalesTemplate: Model<MarketplaceSalesTemplateDoc> =
  (models.MarketplaceSalesTemplate as Model<MarketplaceSalesTemplateDoc>) ||
  model<MarketplaceSalesTemplateDoc>("MarketplaceSalesTemplate", MarketplaceSalesTemplateSchema);

export type MarketplaceOrderItem = {
  productId: Types.ObjectId;
  title: string;
  slug: string;
  image: string;
  productType: string;
  unitPriceCents: number;
  quantity: number;
  categoryIds: string[];
  bundleProductIds: Types.ObjectId[];
};

export type MarketplaceOrderDoc = {
  orderNumber: string;
  userId: string;
  email: string;
  name: string;
  items: MarketplaceOrderItem[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents: number;
  currency: string;
  couponId: Types.ObjectId | null;
  couponCode: string;
  provider: string;
  paymentStatus: string;
  orderStatus: string;
  fulfillmentStatus: string;
  paymentRef: string;
  transactionRef: string;
  /** Secret token in the confirmation link, used by guest buyers to reach their downloads. */
  accessToken: string;
  cartToken: string;
  notes: string;
  /** Copied from the product's "what you get" note for ScalePay orders. */
  scaleNote: string;
  /** Set when this order renews one license key instead of selling products. */
  renewal: {
    licenseId: string;
    appId: string;
    appName: string;
    days: number;
    previousExpiresAt: Date | null;
    newExpiresAt: Date | null;
  } | null;
  statusHistory: { status: string; at: Date; note: string }[];
  paidAt: Date | null;
  refundedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceOrderItemSchema = new Schema<MarketplaceOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "MarketplaceProduct", required: true },
    title: { type: String, required: true, maxlength: 200 },
    slug: { type: String, default: "", maxlength: 120 },
    image: { type: String, default: "", maxlength: 600 },
    productType: { type: String, default: "other", maxlength: 30 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    quantity: { type: Number, default: 1, min: 1, max: 100 },
    categoryIds: { type: [String], default: [] },
    bundleProductIds: { type: [Schema.Types.ObjectId], default: [] },
  },
  { _id: false }
);

const MarketplaceOrderRenewalSchema = new Schema(
  {
    licenseId: { type: String, required: true, maxlength: 80 },
    appId: { type: String, default: "", maxlength: 80 },
    appName: { type: String, default: "", maxlength: 80 },
    days: { type: Number, required: true, min: 1, max: 36500 },
    previousExpiresAt: { type: Date, default: null },
    newExpiresAt: { type: Date, default: null },
  },
  { _id: false }
);

const MarketplaceOrderSchema = new Schema<MarketplaceOrderDoc>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: "", index: true },
    email: { type: String, default: "", lowercase: true, trim: true, maxlength: 254, index: true },
    name: { type: String, default: "", maxlength: 120 },
    items: { type: [MarketplaceOrderItemSchema], default: [] },
    subtotalCents: { type: Number, default: 0, min: 0 },
    discountCents: { type: Number, default: 0, min: 0 },
    taxCents: { type: Number, default: 0, min: 0 },
    totalCents: { type: Number, default: 0, min: 0 },
    refundedCents: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "USD", maxlength: 3 },
    couponId: { type: Schema.Types.ObjectId, ref: "MarketplaceCoupon", default: null },
    couponCode: { type: String, default: "", maxlength: 40 },
    provider: { type: String, default: "test", maxlength: 30 },
    paymentStatus: { type: String, default: "unpaid", index: true },
    orderStatus: { type: String, default: "pending", index: true },
    fulfillmentStatus: { type: String, default: "unfulfilled", index: true },
    paymentRef: { type: String, default: "", maxlength: 300 },
    transactionRef: { type: String, default: "", maxlength: 300 },
    accessToken: { type: String, default: "", index: true },
    cartToken: { type: String, default: "", maxlength: 80 },
    notes: { type: String, default: "", maxlength: 2000 },
    scaleNote: { type: String, default: "", maxlength: 300 },
    renewal: { type: MarketplaceOrderRenewalSchema, default: null },
    statusHistory: { type: Schema.Types.Mixed, default: [] },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

MarketplaceOrderSchema.index({ createdAt: -1 });
MarketplaceOrderSchema.index({ userId: 1, createdAt: -1 });
/* One marketplace order per ScalePay order reference (guards against duplicate webhook deliveries). */
MarketplaceOrderSchema.index(
  { provider: 1, paymentRef: 1 },
  { unique: true, partialFilterExpression: { provider: "scale", paymentRef: { $gt: "" } } }
);

export const MarketplaceOrder: Model<MarketplaceOrderDoc> = modelWithSchema<MarketplaceOrderDoc>("MarketplaceOrder", MarketplaceOrderSchema);

export type MarketplaceTransactionDoc = {
  orderId: Types.ObjectId;
  orderNumber: string;
  provider: string;
  type: "charge" | "refund" | "webhook" | "test";
  amountCents: number;
  currency: string;
  reference: string;
  status: string;
  idempotencyKey: string;
  message: string;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceTransactionSchema = new Schema<MarketplaceTransactionDoc>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "MarketplaceOrder", required: true, index: true },
    orderNumber: { type: String, default: "", maxlength: 40 },
    provider: { type: String, default: "", maxlength: 30 },
    type: { type: String, enum: ["charge", "refund", "webhook", "test"], default: "charge" },
    amountCents: { type: Number, default: 0 },
    currency: { type: String, default: "USD", maxlength: 3 },
    reference: { type: String, default: "", maxlength: 300 },
    status: { type: String, default: "succeeded", maxlength: 40 },
    idempotencyKey: { type: String, required: true, unique: true, maxlength: 300 },
    message: { type: String, default: "", maxlength: 1000 },
  },
  { timestamps: true }
);

export const MarketplaceTransaction: Model<MarketplaceTransactionDoc> =
  (models.MarketplaceTransaction as Model<MarketplaceTransactionDoc>) ||
  model<MarketplaceTransactionDoc>("MarketplaceTransaction", MarketplaceTransactionSchema);

export type MarketplaceAccessDoc = {
  orderId: Types.ObjectId;
  orderNumber: string;
  userId: string;
  email: string;
  productId: Types.ObjectId;
  productTitle: string;
  source: "purchase" | "bundle" | "free" | "grant";
  grantedAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  downloadLimit: number;
  downloadsUsed: number;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceAccessSchema = new Schema<MarketplaceAccessDoc>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "MarketplaceOrder", required: true, index: true },
    orderNumber: { type: String, default: "", maxlength: 40 },
    userId: { type: String, default: "", index: true },
    email: { type: String, default: "", lowercase: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: "MarketplaceProduct", required: true, index: true },
    productTitle: { type: String, default: "", maxlength: 200 },
    source: { type: String, enum: ["purchase", "bundle", "free", "grant"], default: "purchase" },
    grantedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    downloadLimit: { type: Number, default: 0, min: 0 },
    downloadsUsed: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);
MarketplaceAccessSchema.index({ orderId: 1, productId: 1 }, { unique: true });
MarketplaceAccessSchema.index({ userId: 1, createdAt: -1 });
MarketplaceAccessSchema.index({ email: 1, createdAt: -1 });

export const MarketplaceAccess: Model<MarketplaceAccessDoc> =
  (models.MarketplaceAccess as Model<MarketplaceAccessDoc>) ||
  model<MarketplaceAccessDoc>("MarketplaceAccess", MarketplaceAccessSchema);

export type MarketplaceDownloadLogDoc = {
  accessId: Types.ObjectId;
  fileId: Types.ObjectId;
  productId: Types.ObjectId;
  userId: string;
  ip: string;
  userAgent: string;
  createdAt: Date;
};

const MarketplaceDownloadLogSchema = new Schema<MarketplaceDownloadLogDoc>(
  {
    accessId: { type: Schema.Types.ObjectId, ref: "MarketplaceAccess", required: true, index: true },
    fileId: { type: Schema.Types.ObjectId, ref: "MarketplaceProductFile", required: true },
    productId: { type: Schema.Types.ObjectId, ref: "MarketplaceProduct", required: true },
    userId: { type: String, default: "" },
    ip: { type: String, default: "", maxlength: 80 },
    userAgent: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const MarketplaceDownloadLog: Model<MarketplaceDownloadLogDoc> =
  (models.MarketplaceDownloadLog as Model<MarketplaceDownloadLogDoc>) ||
  model<MarketplaceDownloadLogDoc>("MarketplaceDownloadLog", MarketplaceDownloadLogSchema);

export type MarketplaceCouponDoc = {
  code: string;
  type: "percent" | "fixed";
  value: number;
  appliesTo: "all" | "products" | "categories";
  productIds: Types.ObjectId[];
  categoryIds: Types.ObjectId[];
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number; // 0 = unlimited
  perCustomerLimit: number; // 0 = unlimited
  minOrderCents: number;
  active: boolean;
  usedCount: number;
  description: string;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceCouponSchema = new Schema<MarketplaceCouponDoc>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 40, index: true },
    type: { type: String, enum: ["percent", "fixed"], default: "percent" },
    value: { type: Number, default: 0, min: 0 },
    appliesTo: { type: String, enum: ["all", "products", "categories"], default: "all" },
    productIds: { type: [Schema.Types.ObjectId], ref: "MarketplaceProduct", default: [] },
    categoryIds: { type: [Schema.Types.ObjectId], ref: "MarketplaceCategory", default: [] },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    usageLimit: { type: Number, default: 0, min: 0 },
    perCustomerLimit: { type: Number, default: 0, min: 0 },
    minOrderCents: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true, index: true },
    usedCount: { type: Number, default: 0, min: 0 },
    description: { type: String, default: "", maxlength: 200 },
  },
  { timestamps: true }
);

export const MarketplaceCoupon: Model<MarketplaceCouponDoc> =
  (models.MarketplaceCoupon as Model<MarketplaceCouponDoc>) ||
  model<MarketplaceCouponDoc>("MarketplaceCoupon", MarketplaceCouponSchema);

export type MarketplaceCouponRedemptionDoc = {
  couponId: Types.ObjectId;
  couponCode: string;
  orderId: Types.ObjectId;
  userId: string;
  email: string;
  amountCents: number;
  createdAt: Date;
};

const MarketplaceCouponRedemptionSchema = new Schema<MarketplaceCouponRedemptionDoc>(
  {
    couponId: { type: Schema.Types.ObjectId, ref: "MarketplaceCoupon", required: true, index: true },
    couponCode: { type: String, default: "", maxlength: 40 },
    orderId: { type: Schema.Types.ObjectId, ref: "MarketplaceOrder", required: true, index: true },
    userId: { type: String, default: "" },
    email: { type: String, default: "", lowercase: true },
    amountCents: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const MarketplaceCouponRedemption: Model<MarketplaceCouponRedemptionDoc> =
  (models.MarketplaceCouponRedemption as Model<MarketplaceCouponRedemptionDoc>) ||
  model<MarketplaceCouponRedemptionDoc>("MarketplaceCouponRedemption", MarketplaceCouponRedemptionSchema);

export type MarketplaceReviewDoc = {
  productId: Types.ObjectId;
  userId: string;
  orderId: Types.ObjectId;
  name: string;
  email: string;
  rating: number;
  title: string;
  body: string;
  images: string[];
  status: "pending" | "approved" | "hidden" | "rejected";
  verifiedPurchase: boolean;
  adminResponse: string;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceReviewSchema = new Schema<MarketplaceReviewDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "MarketplaceProduct", required: true, index: true },
    userId: { type: String, default: "", index: true },
    orderId: { type: Schema.Types.ObjectId, ref: "MarketplaceOrder", default: null },
    name: { type: String, default: "", maxlength: 80 },
    email: { type: String, default: "", lowercase: true, maxlength: 254 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: "", maxlength: 120 },
    body: { type: String, default: "", maxlength: 4000 },
    images: { type: [String], default: [] },
    status: { type: String, enum: ["pending", "approved", "hidden", "rejected"], default: "pending", index: true },
    verifiedPurchase: { type: Boolean, default: false },
    adminResponse: { type: String, default: "", maxlength: 2000 },
  },
  { timestamps: true }
);
MarketplaceReviewSchema.index({ productId: 1, status: 1, createdAt: -1 });

export const MarketplaceReview: Model<MarketplaceReviewDoc> =
  (models.MarketplaceReview as Model<MarketplaceReviewDoc>) ||
  model<MarketplaceReviewDoc>("MarketplaceReview", MarketplaceReviewSchema);

export type MarketplaceWishlistDoc = {
  visitorToken: string;
  userId: string;
  productIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceWishlistSchema = new Schema<MarketplaceWishlistDoc>(
  {
    visitorToken: { type: String, default: "", index: true, maxlength: 80 },
    userId: { type: String, default: "", index: true, maxlength: 80 },
    productIds: { type: [Schema.Types.ObjectId], ref: "MarketplaceProduct", default: [] },
  },
  { timestamps: true }
);

export const MarketplaceWishlist: Model<MarketplaceWishlistDoc> =
  (models.MarketplaceWishlist as Model<MarketplaceWishlistDoc>) ||
  model<MarketplaceWishlistDoc>("MarketplaceWishlist", MarketplaceWishlistSchema);

export type MarketplaceCartDoc = {
  visitorToken: string;
  userId: string;
  items: { productId: Types.ObjectId; quantity: number; addedAt: Date }[];
  couponCode: string;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceCartSchema = new Schema<MarketplaceCartDoc>(
  {
    visitorToken: { type: String, default: "", index: true, maxlength: 80 },
    userId: { type: String, default: "", index: true, maxlength: 80 },
    items: {
      type: [
        new Schema(
          {
            productId: { type: Schema.Types.ObjectId, ref: "MarketplaceProduct", required: true },
            quantity: { type: Number, default: 1, min: 1, max: 20 },
            addedAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    couponCode: { type: String, default: "", maxlength: 40 },
  },
  { timestamps: true }
);

export const MarketplaceCart: Model<MarketplaceCartDoc> =
  (models.MarketplaceCart as Model<MarketplaceCartDoc>) ||
  model<MarketplaceCartDoc>("MarketplaceCart", MarketplaceCartSchema);

export type MarketplaceSettingsDoc = {
  key: string;
  storeName: string;
  tagline: string;
  currency: string;
  supportEmail: string;
  taxEnabled: boolean;
  taxRatePercent: number;
  defaultDownloadLimit: number;
  defaultAccessDays: number;
  revokeOnRefund: boolean;
  allowGuestCheckout: boolean;
  externalCheckoutNote: string;
  bannerEnabled: boolean;
  bannerTitle: string;
  bannerText: string;
  bannerLink: string;
  bannerLabel: string;
  createdAt: Date;
  updatedAt: Date;
};

const MarketplaceSettingsSchema = new Schema<MarketplaceSettingsDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    storeName: { type: String, default: "TryTools Marketplace", maxlength: 120 },
    tagline: { type: String, default: "Discover. Download. Create. Grow.", maxlength: 200 },
    currency: { type: String, default: "USD", maxlength: 3 },
    supportEmail: { type: String, default: "", maxlength: 200 },
    taxEnabled: { type: Boolean, default: false },
    taxRatePercent: { type: Number, default: 0, min: 0, max: 50 },
    defaultDownloadLimit: { type: Number, default: 0, min: 0 },
    defaultAccessDays: { type: Number, default: 0, min: 0 },
    revokeOnRefund: { type: Boolean, default: true },
    allowGuestCheckout: { type: Boolean, default: true },
    externalCheckoutNote: { type: String, default: "", maxlength: 400 },
    bannerEnabled: { type: Boolean, default: false },
    bannerTitle: { type: String, default: "", maxlength: 160 },
    bannerText: { type: String, default: "", maxlength: 400 },
    bannerLink: { type: String, default: "", maxlength: 600 },
    bannerLabel: { type: String, default: "Explore", maxlength: 40 },
  },
  { timestamps: true }
);

export const MarketplaceSettings: Model<MarketplaceSettingsDoc> =
  (models.MarketplaceSettings as Model<MarketplaceSettingsDoc>) ||
  model<MarketplaceSettingsDoc>("MarketplaceSettings", MarketplaceSettingsSchema);

export type MarketplaceAuditLogDoc = {
  adminEmail: string;
  action: string;
  entity: string;
  entityId: string;
  note: string;
  createdAt: Date;
};

const MarketplaceAuditLogSchema = new Schema<MarketplaceAuditLogDoc>(
  {
    adminEmail: { type: String, default: "" },
    action: { type: String, required: true, maxlength: 60 },
    entity: { type: String, default: "", maxlength: 40 },
    entityId: { type: String, default: "", maxlength: 80 },
    note: { type: String, default: "", maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const MarketplaceAuditLog: Model<MarketplaceAuditLogDoc> =
  (models.MarketplaceAuditLog as Model<MarketplaceAuditLogDoc>) ||
  model<MarketplaceAuditLogDoc>("MarketplaceAuditLog", MarketplaceAuditLogSchema);

export type MarketplaceEmailLogDoc = {
  kind: string;
  to: string;
  subject: string;
  text: string;
  status: "sent" | "queued" | "failed";
  error: string;
  orderId: string;
  createdAt: Date;
};

const MarketplaceEmailLogSchema = new Schema<MarketplaceEmailLogDoc>(
  {
    kind: { type: String, default: "receipt", maxlength: 40 },
    to: { type: String, default: "", lowercase: true, maxlength: 254 },
    subject: { type: String, default: "", maxlength: 240 },
    text: { type: String, default: "" },
    status: { type: String, enum: ["sent", "queued", "failed"], default: "queued", index: true },
    error: { type: String, default: "", maxlength: 400 },
    orderId: { type: String, default: "", index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const MarketplaceEmailLog: Model<MarketplaceEmailLogDoc> =
  (models.MarketplaceEmailLog as Model<MarketplaceEmailLogDoc>) ||
  model<MarketplaceEmailLogDoc>("MarketplaceEmailLog", MarketplaceEmailLogSchema);

export type MarketplaceSearchLogDoc = {
  query: string;
  results: number;
  createdAt: Date;
};

const MarketplaceSearchLogSchema = new Schema<MarketplaceSearchLogDoc>(
  {
    query: { type: String, required: true, lowercase: true, trim: true, maxlength: 100, index: true },
    results: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const MarketplaceSearchLog: Model<MarketplaceSearchLogDoc> =
  (models.MarketplaceSearchLog as Model<MarketplaceSearchLogDoc>) ||
  model<MarketplaceSearchLogDoc>("MarketplaceSearchLog", MarketplaceSearchLogSchema);
