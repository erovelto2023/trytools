import type { LicenseFeatureDef, LicenseSource, LicenseState } from "./rules.ts";

export type LicenseActivationView = {
  deviceId: string;
  deviceName: string;
  activatedAt: string;
  lastSeenAt: string;
};

export type LicenseSubscriptionView = {
  status: "active" | "canceled" | "past_due";
  interval: "month" | "year";
  priceCents: number;
  currency: string;
  renewsAt: string | null;
};

export type LicenseView = {
  id: string;
  appId: string;
  key: string;
  plan: string;
  customerName: string;
  customerEmail: string;
  maxDevices: number;
  expiresAt: string | null;
  status: LicenseState;
  notes: string;
  activations: LicenseActivationView[];
  activationsUsed: number;
  lastValidatedAt: string | null;
  buyerUserId: string;
  orderId: string;
  orderNumber: string;
  source: LicenseSource;
  isTrial: boolean;
  trialConvertedAt: string | null;
  versionLimit: string;
  features: string[];
  subscription: LicenseSubscriptionView | null;
  createdAt: string;
  updatedAt: string;
};

export type LicenseAppView = {
  id: string;
  productId: string;
  name: string;
  description: string;
  version: string;
  keyPrefix: string;
  defaultMaxDevices: number;
  keyHint: string;
  keyCreatedAt: string;
  marketplaceProductId: string;
  features: LicenseFeatureDef[];
  licenseCount: number;
  activationCount: number;
  createdAt: string;
  updatedAt: string;
};

export type LicensePlanView = {
  id: string;
  appId: string;
  appName: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  interval: "one_time" | "month" | "year" | "lifetime";
  features: string[];
  accessDays: number;
  maxDevices: number;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

export type LicenseWebhookView = {
  id: string;
  url: string;
  events: string[];
  secret: string;
  active: boolean;
  lastStatus: number;
  lastAttemptAt: string | null;
  createdAt: string;
};

export type LicenseEmailTemplateView = {
  key: string;
  name: string;
  subject: string;
  body: string;
  enabled: boolean;
  updatedAt: string;
};

export type LicenseEmailLogView = {
  id: string;
  templateKey: string;
  to: string;
  subject: string;
  status: "sent" | "queued" | "failed";
  error: string;
  createdAt: string;
};

export type LicenseSettingsView = {
  offlineGraceDays: number;
  checkIntervalHours: number;
  defaultTrialDays: number;
};

export type BuyerLicenseRenewalView = {
  priceCents: number;
  currency: string;
  days: number;
};

export type BuyerLicenseView = LicenseView & {
  appName: string;
  appVersion: string;
  appDescription: string;
  productTitle: string;
  productSlug: string;
  /** Present when the buyer can buy a renewal for this license. */
  renewal: BuyerLicenseRenewalView | null;
};

export type MarketplaceProductOption = {
  id: string;
  title: string;
  slug: string;
  productType: string;
  status: string;
};

export type AdminLicenseAppView = LicenseAppView & {
  ownerName: string;
  ownerEmail: string;
  linkedProductTitle: string;
  linkedProductSlug: string;
  linkedProductType: string;
};

export type AdminLicenseView = LicenseView & {
  appName: string;
};

export type AdminLicensingData = {
  apps: AdminLicenseAppView[];
  licenses: AdminLicenseView[];
  products: MarketplaceProductOption[];
};
