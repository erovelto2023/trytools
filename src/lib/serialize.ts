import type { AdPlacement } from "./ad-constants";
import { affiliatePagesFor, type AffiliatePageType } from "./affiliate-pages";
import { formatDateInput } from "./ad-constants";
import type { AdvertisementDoc, AffiliateDoc, LandingPageDoc, PostDoc } from "./models";
import {
  clampPostLayout,
  clampReaderPlan,
  sanitizeConnectedSlugs,
  sanitizeFaqs,
  sanitizeKeyPoints,
  sanitizeSeriesOrder,
  type PostFaq,
  type PostLayout,
} from "./blog-query";
import { sanitizeEngagements, type PostEngagement } from "./engagement";
import { adStatus, type AdStatus } from "./ads";
import { DEFAULT_ACCENT, sanitizeBlocks, type AdminPage } from "./pages";

type WithId = { _id: unknown };

export type AdminAffiliate = {
  id: string;
  name: string;
  url: string;
  slug: string;
  description: string;
  imageUrl: string;
  bannerImageUrl: string;
  ctaText: string;
  placement: "floating" | "inline" | "both";
  pages: AffiliatePageType[];
  active: boolean;
  priority: number;
  clicks: number;
  createdAt: string;
};

export type AdminPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  author: string;
  tags: string[];
  published: boolean;
  membersOnly: boolean;
  minPlan: "free" | "pro" | "premium";
  previewParagraphs: number;
  scheduledAt: string;
  previewToken: string;
  toolSlugs: string[];
  layout: PostLayout;
  sponsor: string;
  videoUrl: string;
  engagements: PostEngagement[];
  keyPoints: string[];
  faqs: PostFaq[];
  series: string;
  seriesOrder: number;
  connectedSlugs: string[];
  authorBio: string;
  lastEmailedAt: string;
  affiliateId: string | null;
  views: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminAdvertisement = {
  id: string;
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
  startDate: string;
  endDate: string;
  durationMonths: number;
  contactName: string;
  contactEmail: string;
  notes: string;
  source: "admin" | "request";
  clicks: number;
  status: AdStatus;
  createdAt: string;
};

export function serializeAffiliate(doc: WithId & AffiliateDoc): AdminAffiliate {
  return {
    id: String(doc._id),
    name: doc.name,
    url: doc.url,
    slug: doc.slug ?? "",
    description: doc.description ?? "",
    imageUrl: doc.imageUrl ?? "",
    bannerImageUrl: doc.bannerImageUrl ?? "",
    ctaText: doc.ctaText ?? "Learn more",
    placement: doc.placement ?? "both",
    pages: affiliatePagesFor(doc),
    active: Boolean(doc.active),
    priority: doc.priority ?? 0,
    clicks: doc.clicks ?? 0,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export function serializePost(doc: WithId & PostDoc): AdminPost {
  return {
    id: String(doc._id),
    title: doc.title,
    slug: doc.slug,
    excerpt: doc.excerpt ?? "",
    content: doc.content ?? "",
    coverImage: doc.coverImage ?? "",
    author: doc.author ?? "TryTools Team",
    tags: doc.tags ?? [],
    published: Boolean(doc.published),
    membersOnly: Boolean(doc.membersOnly),
    minPlan: clampReaderPlan(doc.minPlan),
    previewParagraphs: typeof doc.previewParagraphs === "number" ? doc.previewParagraphs : 2,
    scheduledAt: doc.scheduledAt ? new Date(doc.scheduledAt).toISOString() : "",
    previewToken: doc.previewToken ?? "",
    toolSlugs: Array.isArray(doc.toolSlugs) ? doc.toolSlugs : [],
    layout: clampPostLayout(doc.layout),
    sponsor: doc.sponsor ?? "",
    videoUrl: doc.videoUrl ?? "",
    engagements: sanitizeEngagements(doc.engagements),
    keyPoints: sanitizeKeyPoints(doc.keyPoints),
    faqs: sanitizeFaqs(doc.faqs),
    series: doc.series ?? "",
    seriesOrder: sanitizeSeriesOrder(doc.seriesOrder),
    connectedSlugs: sanitizeConnectedSlugs(doc.connectedSlugs, doc.slug),
    authorBio: doc.authorBio ?? "",
    lastEmailedAt: doc.lastEmailedAt ? new Date(doc.lastEmailedAt).toISOString() : "",
    affiliateId: doc.affiliateId ?? null,
    views: doc.views ?? 0,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

export function serializePage(doc: WithId & LandingPageDoc): AdminPage {
  return {
    id: String(doc._id),
    title: doc.title ?? "",
    slug: doc.slug ?? "",
    status: doc.status === "published" ? "published" : "draft",
    mode: doc.mode === "html" ? "html" : "builder",
    blocks: sanitizeBlocks(doc.blocks),
    html: doc.html ?? "",
    headCode: doc.headCode ?? "",
    bodyCode: doc.bodyCode ?? "",
    metaTitle: doc.metaTitle ?? "",
    metaDescription: doc.metaDescription ?? "",
    ogImage: doc.ogImage ?? "",
    theme: doc.theme === "dark" ? "dark" : "light",
    accent: doc.accent || DEFAULT_ACCENT,
    noindex: Boolean(doc.noindex),
    views: doc.views ?? 0,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

export function serializeAdvertisement(doc: WithId & AdvertisementDoc): AdminAdvertisement {
  return {
    id: String(doc._id),
    name: doc.name,
    title: doc.title,
    url: doc.url,
    description: doc.description ?? "",
    imageUrl: doc.imageUrl ?? "",
    ctaText: doc.ctaText ?? "Learn more",
    placement: doc.placement ?? "both",
    active: Boolean(doc.active),
    paid: Boolean(doc.paid),
    priority: doc.priority ?? 0,
    startDate: formatDateInput(doc.startDate),
    endDate: formatDateInput(doc.endDate),
    durationMonths: doc.durationMonths ?? 1,
    contactName: doc.contactName ?? "",
    contactEmail: doc.contactEmail ?? "",
    notes: doc.notes ?? "",
    source: doc.source === "request" ? "request" : "admin",
    clicks: doc.clicks ?? 0,
    status: adStatus(doc),
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}
