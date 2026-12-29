import { Schema, model, models, type Model } from "mongoose";
import type { LicenseActivationData, LicenseSource, LicenseStatusStored } from "./rules.ts";

/** Replace a cached model when HMR kept an older schema in development. */
function modelWithSchema<T>(name: string, schema: Schema<T>): Model<T> {
  const existing = models[name] as Model<T> | undefined;
  if (existing && Object.keys(schema.paths).every((path) => existing.schema.path(path))) {
    return existing;
  }
  if (existing) delete (models as Record<string, unknown>)[name];
  return model<T>(name, schema);
}

export type LicenseAppDoc = {
  userId: string;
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
  createdAt: Date;
  updatedAt: Date;
};

const LicenseAppSchema = new Schema<LicenseAppDoc>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: "", maxlength: 300 },
    version: { type: String, default: "1.0.0", maxlength: 30 },
    keyPrefix: { type: String, required: true, maxlength: 8 },
    defaultMaxDevices: { type: Number, default: 1, min: 1, max: 50 },
    keyHash: { type: String, required: true, unique: true, index: true },
    keyHint: { type: String, default: "", maxlength: 40 },
    keyCreatedAt: { type: Date, default: () => new Date() },
    marketplaceProductId: { type: String, default: "", maxlength: 80, index: true },
  },
  { timestamps: true }
);

LicenseAppSchema.index({ userId: 1, createdAt: -1 });
LicenseAppSchema.index({ marketplaceProductId: 1 });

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
  lastValidatedAt: Date | null;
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

const LicenseSchema = new Schema<LicenseDoc>(
  {
    userId: { type: String, required: true, index: true },
    buyerUserId: { type: String, default: "", maxlength: 80, index: true },
    orderId: { type: String, default: "", maxlength: 80, index: true },
    orderNumber: { type: String, default: "", maxlength: 60 },
    source: { type: String, enum: ["manual", "purchase", "admin", "free"], default: "manual" },
    appId: { type: String, required: true, index: true },
    key: { type: String, required: true, maxlength: 80 },
    keyNormalized: { type: String, required: true, unique: true, index: true },
    plan: { type: String, default: "Standard", maxlength: 40 },
    customerName: { type: String, default: "", maxlength: 100 },
    customerEmail: { type: String, default: "", maxlength: 200, index: true },
    maxDevices: { type: Number, default: 1, min: 1, max: 50 },
    expiresAt: { type: Date, default: null },
    status: { type: String, enum: ["active", "revoked"], default: "active" },
    notes: { type: String, default: "", maxlength: 500 },
    activations: { type: [LicenseActivationSchema], default: [] },
    revokedAt: { type: Date, default: null },
    lastValidatedAt: { type: Date, default: null },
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
