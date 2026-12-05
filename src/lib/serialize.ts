import type { AffiliateDoc, PostDoc } from "./models";

type WithId = { _id: unknown };

export type AdminAffiliate = {
  id: string;
  name: string;
  url: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  placement: "floating" | "inline" | "both";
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
  affiliateId: string | null;
  views: number;
  createdAt: string;
  updatedAt: string;
};

export function serializeAffiliate(doc: WithId & AffiliateDoc): AdminAffiliate {
  return {
    id: String(doc._id),
    name: doc.name,
    url: doc.url,
    description: doc.description ?? "",
    imageUrl: doc.imageUrl ?? "",
    ctaText: doc.ctaText ?? "Learn more",
    placement: doc.placement ?? "both",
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
    affiliateId: doc.affiliateId ?? null,
    views: doc.views ?? 0,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}
