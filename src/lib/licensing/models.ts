import { Schema, model, models, type Model } from "mongoose";
import type {
  LicenseActivationData,
  LicenseFeatureDef,
  LicenseSource,
  LicenseStatusStored,
  LicenseSubscriptionData,
} from "./rules.ts";

/** Replace a cached model when HMR kept an older schema in development. */
function modelWithSchema<T>(name: string, schema: Schema<T>): Model<T> {
  const existing = models[name] as Model<T> | undefined;
  if (existing && Object.keys(schema.paths).every((path) => existing.schema.path(path))) {
    return existing;
  }
  if (existing) delete (models as Record<string, unknown>)[name];
  return model<T>(name, schema);
}

const LicenseFeatureSchema = new Schema<LicenseFeatureDef>(
  {
    key: { type: String, required: true, maxlength: 40 },
    name: { type: String, required: true, maxlength: 60 },
    description: { type: String, default: "", maxlength: 160 },
  },
  { _id: false }
);

export type LicenseAppDoc = {
  userId: string;
  /** Stable public product id, for example prd_ab12cd34ef. */
  productId: string;
  name: string;
  description: string;
  version: string;
  keyPrefix: string;
  defaultMaxDevices: number;
  keyHash: string;
  keyHint: string;
  keyCreatedAt: Date;
  /** Marketplace product that issues a license key when a buyer pays for it. */
  marketplaceProductId: string;
  /** Feature catalog for this app. Plan and license feature keys refer to these. */
  features: LicenseFeatureDef[];
  createdAt: Date;
  updatedAt: Date;
};

const LicenseAppSchema = new Schema<LicenseAppDoc>(
  {
    userId: { type: String, required: true, index: true },
    productId: { type: String, default: "", maxlength: 40 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: "", maxlength: 300 },
    version: { type: String, default: "1.0.0", maxlength: 30 },
    keyPrefix: { type: String, required: true, maxlength: 8 },
    defaultMaxDevices: { type: Number, default: 1, min: 1, max: 50 },
    keyHash: { type: String, required: true, unique: true, index: true },
    keyHint: { type: String, default: "", maxlength: 40 },
    keyCreatedAt: { type: Date, default: () => new Date() },
    marketplaceProductId: { type: String, default: "", maxlength: 80, index: true },
    features: { type: [LicenseFeatureSchema], default: [] },
  },
  { timestamps: true }
);

LicenseAppSchema.index({ userId: 1, createdAt: -1 });
LicenseAppSchema.index({ marketplaceProductId: 1 });
LicenseAppSchema.index(
  { productId: 1 },
  { unique: true, partialFilterExpression: { productId: { $gt: "" } } }
);

export const LicenseApp: Model<LicenseAppDoc> = modelWithSchema<LicenseAppDoc>(
  "LicenseApp",
  LicenseAppSchema
);

export type LicenseDoc = {
  /** Account that owns the app and manages its license keys. */
  userId: string;
  /** Buyer account, when the license came from a marketplace purchase. */
  buyerUserId: string;
  /** Marketplace order that issued this key, when any. */
  orderId: string;
  orderNumber: string;
  source: LicenseSource;
  appId: string;
  key: string;
  keyNormalized: string;
  plan: string;
  customerName: string;
  customerEmail: string;
  maxDevices: number;
  expiresAt: Date | null;
  status: LicenseStatusStored;
  notes: string;
  activations: LicenseActivationData[];
  revokedAt: Date | null;
  suspendedAt: Date | null;
  lastValidatedAt: Date | null;
  /** True for trial licenses, also after conversion. */
  isTrial: boolean;
  trialConvertedAt: Date | null;
  /** Highest app version this license can run. Empty means every version. */
  versionLimit: string;
  /** Extra feature keys granted to this license on top of its plan features. */
  features: string[];
  subscription: LicenseSubscriptionData | null;
  createdAt: Date;
  updatedAt: Date;
};

const LicenseActivationSchema = new Schema<LicenseActivationData>(
  {
    deviceId: { type: String, required: true, maxlength: 128 },
    deviceName: { type: String, default: "", maxlength: 80 },
    activatedAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
  },
  { _id: false }
);

const LicenseSubscriptionSchema = new Schema<LicenseSubscriptionData>(
  {
    status: { type: String, enum: ["active", "canceled", "past_due"], default: "active" },
    interval: { type: String, enum: ["month", "year"], default: "month" },
    priceCents: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "USD", maxlength: 3 },
    renewsAt: { type: Date, default: null },
  },
  { _id: false }
);

const LicenseSchema = new Schema<LicenseDoc>(
  {
    userId: { type: String, required: true, index: true },
    buyerUserId: { type: String, default: "", maxlength: 80, index: true },
    orderId: { type: String, default: "", maxlength: 80, index: true },
    orderNumber: { type: String, default: "", maxlength: 60 },
    source: { type: String, enum: ["manual", "purchase", "admin", "free", "trial"], default: "manual" },
    appId: { type: String, required: true, index: true },
    key: { type: String, required: true, maxlength: 80 },
    keyNormalized: { type: String, required: true, unique: true, index: true },
    plan: { type: String, default: "Standard", maxlength: 40 },
    customerName: { type: String, default: "", maxlength: 100 },
    customerEmail: { type: String, default: "", maxlength: 200, index: true },
    maxDevices: { type: Number, default: 1, min: 1, max: 50 },
    expiresAt: { type: Date, default: null },
    status: { type: String, enum: ["active", "revoked", "suspended"], default: "active" },
    notes: { type: String, default: "", maxlength: 500 },
    activations: { type: [LicenseActivationSchema], default: [] },
    revokedAt: { type: Date, default: null },
    suspendedAt: { type: Date, default: null },
    lastValidatedAt: { type: Date, default: null },
    isTrial: { type: Boolean, default: false },
    trialConvertedAt: { type: Date, default: null },
    versionLimit: { type: String, default: "", maxlength: 30 },
    features: { type: [String], default: [] },
    subscription: { type: LicenseSubscriptionSchema, default: null },
  },
  { timestamps: true }
);

LicenseSchema.index({ appId: 1, createdAt: -1 });
LicenseSchema.index({ orderId: 1, appId: 1 });
LicenseSchema.index({ customerEmail: 1, createdAt: -1 });

export const License: Model<LicenseDoc> = modelWithSchema<LicenseDoc>(
  "License",
  LicenseSchema
);

export type LicensePlanDoc = {
  appId: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  interval: "one_time" | "month" | "year" | "lifetime";
  features: string[];
  /** Days until a new key expires. Zero means no expiry. */
  accessDays: number;
  /** Default device limit for new keys. Zero uses the app default. */
  maxDevices: number;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const LicensePlanSchema = new Schema<LicensePlanDoc>(
  {
    appId: { type: String, required: true, index: true },
    name: { type: String, required: true, maxlength: 40 },
    description: { type: String, default: "", maxlength: 200 },
    priceCents: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "USD", maxlength: 3 },
    interval: { type: String, enum: ["one_time", "month", "year", "lifetime"], default: "one_time" },
    features: { type: [String], default: [] },
    accessDays: { type: Number, default: 0, min: 0, max: 3650 },
    maxDevices: { type: Number, default: 0, min: 0, max: 50 },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

LicensePlanSchema.index({ appId: 1, name: 1 }, { unique: true });

export const LicensePlan: Model<LicensePlanDoc> = modelWithSchema<LicensePlanDoc>(
  "LicensePlan",
  LicensePlanSchema
);

export type LicenseEventDoc = {
  type: string;
  actor: string;
  appId: string;
  licenseId: string;
  message: string;
  createdAt: Date;
};

const LicenseEventSchema = new Schema<LicenseEventDoc>({
  type: { type: String, required: true, maxlength: 80 },
  actor: { type: String, default: "", maxlength: 200 },
  appId: { type: String, default: "", maxlength: 80, index: true },
  licenseId: { type: String, default: "", maxlength: 80 },
  message: { type: String, default: "", maxlength: 500 },
  createdAt: { type: Date, default: () => new Date(), index: true },
});

export const LicenseEvent: Model<LicenseEventDoc> = modelWithSchema<LicenseEventDoc>(
  "LicenseEvent",
  LicenseEventSchema
);

export type LicenseApiLogDoc = {
  action: string;
  ok: boolean;
  code: string;
  status: number;
  appId: string;
  licenseId: string;
  deviceId: string;
  ip: string;
  version: string;
  createdAt: Date;
};

const LicenseApiLogSchema = new Schema<LicenseApiLogDoc>({
  action: { type: String, default: "", maxlength: 20 },
  ok: { type: Boolean, default: false },
  code: { type: String, default: "", maxlength: 60 },
  status: { type: Number, default: 0 },
  appId: { type: String, default: "", maxlength: 80, index: true },
  licenseId: { type: String, default: "", maxlength: 80 },
  deviceId: { type: String, default: "", maxlength: 128 },
  ip: { type: String, default: "", maxlength: 80 },
  version: { type: String, default: "", maxlength: 30 },
  createdAt: { type: Date, default: () => new Date(), index: true },
});

/** Verification request rows are kept for 30 days. */
LicenseApiLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const LicenseApiLog: Model<LicenseApiLogDoc> = modelWithSchema<LicenseApiLogDoc>(
  "LicenseApiLog",
  LicenseApiLogSchema
);

export type LicenseWebhookDoc = {
  url: string;
  events: string[];
  secret: string;
  active: boolean;
  lastStatus: number;
  lastAttemptAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const LicenseWebhookSchema = new Schema<LicenseWebhookDoc>(
  {
    url: { type: String, required: true, maxlength: 500 },
    events: { type: [String], default: [] },
    secret: { type: String, default: "", maxlength: 120 },
    active: { type: Boolean, default: true },
    lastStatus: { type: Number, default: 0 },
    lastAttemptAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const LicenseWebhook: Model<LicenseWebhookDoc> = modelWithSchema<LicenseWebhookDoc>(
  "LicenseWebhook",
  LicenseWebhookSchema
);

export type LicenseEmailTemplateDoc = {
  key: string;
  name: string;
  subject: string;
  body: string;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const LicenseEmailTemplateSchema = new Schema<LicenseEmailTemplateDoc>(
  {
    key: { type: String, required: true, unique: true, maxlength: 60 },
    name: { type: String, required: true, maxlength: 80 },
    subject: { type: String, required: true, maxlength: 200 },
    body: { type: String, required: true, maxlength: 5000 },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const LicenseEmailTemplate: Model<LicenseEmailTemplateDoc> =
  modelWithSchema<LicenseEmailTemplateDoc>("LicenseEmailTemplate", LicenseEmailTemplateSchema);

export type LicenseEmailLogDoc = {
  /** License app the email belongs to. Empty for emails sent outside an app. */
  appId: string;
  licenseId: string;
  templateKey: string;
  to: string;
  subject: string;
  text: string;
  status: "sent" | "queued" | "failed";
  error: string;
  createdAt: Date;
};

const LicenseEmailLogSchema = new Schema<LicenseEmailLogDoc>({
  appId: { type: String, default: "", maxlength: 80, index: true },
  licenseId: { type: String, default: "", maxlength: 80 },
  templateKey: { type: String, default: "", maxlength: 60 },
  to: { type: String, default: "", maxlength: 200 },
  subject: { type: String, default: "", maxlength: 200 },
  text: { type: String, default: "", maxlength: 20000 },
  status: { type: String, enum: ["sent", "queued", "failed"], default: "queued" },
  error: { type: String, default: "", maxlength: 300 },
  createdAt: { type: Date, default: () => new Date(), index: true },
});

export const LicenseEmailLog: Model<LicenseEmailLogDoc> = modelWithSchema<LicenseEmailLogDoc>(
  "LicenseEmailLog",
  LicenseEmailLogSchema
);

export type LicenseSettingsDoc = {
  key: string;
  offlineGraceDays: number;
  checkIntervalHours: number;
  defaultTrialDays: number;
  createdAt: Date;
  updatedAt: Date;
};

const LicenseSettingsSchema = new Schema<LicenseSettingsDoc>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    offlineGraceDays: { type: Number, default: 7, min: 1, max: 30 },
    checkIntervalHours: { type: Number, default: 24, min: 1, max: 168 },
    defaultTrialDays: { type: Number, default: 14, min: 1, max: 365 },
  },
  { timestamps: true }
);

export const LicenseSettings: Model<LicenseSettingsDoc> = modelWithSchema<LicenseSettingsDoc>(
  "LicenseSettings",
  LicenseSettingsSchema
);

export type LicenseSigningKeyDoc = {
  keyId: string;
  /** Raw 32-byte Ed25519 public key, base64. */
  publicKey: string;
  /** PKCS8 DER private key, base64. */
  privateKey: string;
  createdAt: Date;
};

const LicenseSigningKeySchema = new Schema<LicenseSigningKeyDoc>({
  keyId: { type: String, required: true, unique: true, default: "default" },
  publicKey: { type: String, required: true },
  privateKey: { type: String, required: true },
  createdAt: { type: Date, default: () => new Date() },
});

export const LicenseSigningKey: Model<LicenseSigningKeyDoc> = modelWithSchema<LicenseSigningKeyDoc>(
  "LicenseSigningKey",
  LicenseSigningKeySchema
);
