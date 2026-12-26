import type { ProductType, SalesSection, SectionBackground } from "./core";

/** Serializable shapes passed from server components to client components. */

export type PublicProduct = {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  image: string;
  categoryNames: string[];
  categorySlugs: string[];
  primaryCategorySlug: string;
  type: ProductType | string;
  typeLabel: string;
  priceCents: number;
  salePriceCents: number | null;
  finalPriceCents: number;
  currency: string;
  featured: boolean;
  bestseller: boolean;
  isNew: boolean;
  rating: number;
  ratingCount: number;
  vendor: string;
  free: boolean;
  salesMode: "internal" | "external";
  createdAt: string;
};

export type ProductFileView = {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  version: string;
  downloadable: boolean;
  createdAt: string;
};

export type BundleItemView = { id: string; title: string; slug: string; image: string; finalPriceCents: number };

export type ProductDetail = PublicProduct & {
  description: string;
  gallery: string[];
  previewImages: string[];
  tags: string[];
  keywords: string[];
  sku: string;
  salesSections: SalesSection[];
  externalUrl: string;
  externalDeliveryUrl: string;
  /** True when checkout runs on the owner's ScalePay hosted checkout link. */
  scalePay: boolean;
  /** "button" opens the ScalePay checkout; "embed" shows it inline and needs scaleEmbed. */
  scaleDisplay: "button" | "embed";
  scaleEmbed: { campaignId: string; flowId: string; cardId: string } | null;
  downloadLimit: number;
  accessDays: number;
  files: ProductFileView[];
  bundleItems: BundleItemView[];
  seoTitle: string;
  seoDescription: string;
  updatedAt: string;
  publishedAt: string;
};

export type CategoryView = {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  icon: string;
  parentId: string | null;
  order: number;
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
  productCount: number;
  children: CategoryView[];
};

export type SettingsView = {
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
};

export type AdminProductSummary = {
  id: string;
  title: string;
  slug: string;
  status: string;
  productType: string;
  typeLabel: string;
  priceCents: number;
  salePriceCents: number | null;
  finalPriceCents: number;
  currency: string;
  image: string;
  featured: boolean;
  bestseller: boolean;
  vendor: string;
  categoryNames: string[];
  sku: string;
  salesCount: number;
  viewCount: number;
  fileCount: number;
  updatedAt: string;
  publishedAt: string;
};

export type AdminProduct = {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  mainImage: string;
  gallery: string[];
  previewImages: string[];
  categoryIds: string[];
  primaryCategoryId: string;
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
  status: string;
  publishedAt: string;
  vendor: string;
  salesMode: "internal" | "external";
  externalUrl: string;
  externalDeliveryUrl: string;
  scaleProductId: string;
  scaleCheckoutUrl: string;
  scaleCampaignId: string;
  scaleFlowId: string;
  scaleCardId: string;
  scaleDisplay: "button" | "embed";
  scaleNote: string;
  downloadLimit: number;
  accessDays: number;
  bundleProductIds: string[];
  salesSections: SalesSection[];
  seoTitle: string;
  seoDescription: string;
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  files: ProductFileView[];
};

export type ProductInput = Omit<
  AdminProduct,
  "id" | "ratingAvg" | "ratingCount" | "salesCount" | "viewCount" | "createdAt" | "updatedAt" | "files"
>;

export type SalesTemplateView = { id: string; name: string; sections: SalesSection[]; updatedAt: string };

export type PublicReview = {
  id: string;
  productId: string;
  name: string;
  rating: number;
  title: string;
  body: string;
  images: string[];
  verifiedPurchase: boolean;
  adminResponse: string;
  createdAt: string;
};

export type AdminReview = PublicReview & {
  email: string;
  status: string;
  productTitle: string;
  productSlug: string;
};

export type CartLine = {
  productId: string;
  title: string;
  slug: string;
  image: string;
  typeLabel: string;
  unitPriceCents: number;
  regularPriceCents: number;
  quantity: number;
  free: boolean;
  salesMode: "internal" | "external";
  available: boolean;
};

export type CartCoupon = {
  code: string;
  discountCents: number;
  label: string;
};

export type CartView = {
  lines: CartLine[];
  count: number;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  coupon: CartCoupon | null;
  couponError: string;
  taxEnabled: boolean;
  taxRatePercent: number;
  hasExternalOnly: boolean;
  hasUnavailable: boolean;
};

export type OrderItemView = {
  productId: string;
  title: string;
  slug: string;
  image: string;
  productType: string;
  unitPriceCents: number;
  quantity: number;
};

export type OrderView = {
  id: string;
  orderNumber: string;
  userId: string;
  email: string;
  name: string;
  items: OrderItemView[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents: number;
  currency: string;
  couponCode: string;
  provider: string;
  paymentStatus: string;
  orderStatus: string;
  fulfillmentStatus: string;
  paymentRef: string;
  transactionRef: string;
  notes: string;
  /** Product's short "what you get" note. Only set on ScalePay orders. */
  scaleNote: string;
  statusHistory: { status: string; at: string; note: string }[];
  paidAt: string;
  refundedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type DownloadLinkView = {
  fileId: string;
  filename: string;
  size: number;
  version: string;
  mimeType: string;
  url: string;
  expiresInMinutes: number;
};

export type AccessView = {
  id: string;
  orderId: string;
  orderNumber: string;
  productId: string;
  productTitle: string;
  productSlug: string;
  productImage: string;
  productType: string;
  source: string;
  grantedAt: string;
  expiresAt: string;
  revokedAt: string;
  downloadLimit: number;
  downloadsUsed: number;
  active: boolean;
  downloads: DownloadLinkView[];
  /** Product's short "what you get" note, only for ScalePay orders. */
  scaleNote: string;
  externalDeliveryUrl: string;
  notes: string;
};

export type CouponView = {
  id: string;
  code: string;
  type: "percent" | "fixed";
  value: number;
  appliesTo: "all" | "products" | "categories";
  productIds: string[];
  categoryIds: string[];
  startsAt: string;
  endsAt: string;
  usageLimit: number;
  perCustomerLimit: number;
  minOrderCents: number;
  active: boolean;
  usedCount: number;
  description: string;
};

export type AdminCustomerRow = {
  email: string;
  name: string;
  userId: string;
  orders: number;
  paidOrders: number;
  totalSpentCents: number;
  lastOrderAt: string;
  createdAt: string;
};

export type AnalyticsRange = { from: string; to: string };

export type AnalyticsView = {
  range: AnalyticsRange;
  grossCents: number;
  refundsCents: number;
  netCents: number;
  paidOrders: number;
  pendingOrders: number;
  averageOrderCents: number;
  refundRatePercent: number;
  unitsSold: number;
  productViews: number;
  newCustomers: number;
  returningCustomers: number;
  salesByDay: { day: string; cents: number; orders: number }[];
  topProducts: { productId: string; title: string; units: number; cents: number }[];
  revenueByCategory: { categoryId: string; name: string; cents: number }[];
  couponPerformance: { code: string; uses: number; cents: number }[];
  recentOrders: OrderView[];
};

export type SectionPreviewData = {
  product: PublicProduct;
  sections: SalesSection[];
  fileCount: number;
  externalUrl: string;
};

/** Background class for a sales section. */
export function sectionBackgroundClass(background: SectionBackground | string): string {
  switch (background) {
    case "navy":
      return "bg-[#0b1226] text-slate-100";
    case "aurora":
      return "bg-[radial-gradient(900px_400px_at_20%_0%,rgba(52,120,255,0.35),transparent_70%),radial-gradient(700px_380px_at_90%_20%,rgba(124,58,237,0.3),transparent_65%)] bg-[#0b1226]";
    case "soft":
      return "bg-slate-50";
    case "gold":
      return "bg-[linear-gradient(135deg,rgba(255,181,71,0.16),rgba(52,120,255,0.1))]";
    default:
      return "";
  }
}
