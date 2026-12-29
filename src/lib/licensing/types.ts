import type { LicenseSource, LicenseState } from "./rules.ts";

export type LicenseActivationView = {
  deviceId: string;
  deviceName: string;
  activatedAt: string;
  lastSeenAt: string;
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
  createdAt: string;
  updatedAt: string;
};

export type LicenseAppView = {
  id: string;
  name: string;
  description: string;
  version: string;
  keyPrefix: string;
  defaultMaxDevices: number;
  keyHint: string;
  keyCreatedAt: string;
  marketplaceProductId: string;
  licenseCount: number;
  activationCount: number;
  createdAt: string;
  updatedAt: string;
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
