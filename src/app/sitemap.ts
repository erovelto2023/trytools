import type { MetadataRoute } from "next";
import { categories, tools } from "@/lib/tools";
import { HUBS } from "@/lib/hubs";
import { getAllLivePosts } from "@/lib/blog";
import { authorSlug, collectTags } from "@/lib/blog-query";
import { redirectForTool } from "@/lib/tool-redirects";
import { dbConnect } from "@/lib/mongodb";
import { listCategoryViews, liveProductFilter } from "@/lib/marketplace/data";
import { MarketplaceProduct } from "@/lib/marketplace/models";
import { glossaryCategorySlug } from "@/lib/seo";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

/* Read the database on every request, so new posts, terms and deals appear without a rebuild. */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const posts = await getAllLivePosts().catch(() => []);
  const tags = collectTags(posts);

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/tools`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteUrl}/habits`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/wedding`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/hubs`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    ...HUBS.filter((hub) => !hub.custom).map((hub) => ({
      url: `${siteUrl}/hubs/${hub.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: `${siteUrl}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${siteUrl}/glossary`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/blog/network`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/pricing`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/advertise`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/request-tool`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/word-guess`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/word-guess/play/daily`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/word-guess/play/custom`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/word-guess/lists`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/word-guess/how-to-play`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/word-guess/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${siteUrl}/reel-signal`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${siteUrl}/clipwright`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${siteUrl}/clipwright/storyboard`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/clipwright/prompter`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/clipwright/recorder`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/clipwright/cuts`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/clipwright/shorts`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/clipwright/editor`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/clipwright/brand`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/reel-signal/trends`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${siteUrl}/reel-signal/keywords`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/reel-signal/videos`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/reel-signal/channels`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/reel-signal/comments`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/reel-signal/brief`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/reel-signal/tags`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/reel-signal/titles`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];

  const categoryPages: MetadataRoute.Sitemap = categories.map((category) => ({
    url: `${siteUrl}/categories/${category.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const toolPages: MetadataRoute.Sitemap = tools
    .filter((tool) => tool.status !== "retired" && !redirectForTool(tool.slug))
    .map((tool) => ({
      url: `${siteUrl}/tools/${tool.slug}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    }));

  const postPages: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${siteUrl}/blog/${post.slug}`,
    lastModified: post.updatedAt ? new Date(post.updatedAt) : new Date(post.createdAt),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const tagPages: MetadataRoute.Sitemap = tags.map((tag) => ({
    url: `${siteUrl}/blog/tag/${tag.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.5,
  }));

  const authorNames = [...new Set(posts.map((post) => post.author.trim()).filter(Boolean))];
  const authorPages: MetadataRoute.Sitemap = authorNames
    .map((name) => ({ name, slug: authorSlug(name) }))
    .filter((item) => item.slug)
    .map((item) => ({
      url: `${siteUrl}/blog/author/${item.slug}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.5,
    }));

  /* Marketplace: only live, public products and database categories are listed. */
  const marketPages: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/marketplace`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/marketplace/all`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${siteUrl}/marketplace/new`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${siteUrl}/marketplace/popular`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${siteUrl}/marketplace/free`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/marketplace/bundles`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
  ];
  try {
    await dbConnect();
    const tree = await listCategoryViews();
    const flat: typeof tree = [];
    const walk = (nodes: typeof tree) => {
      for (const node of nodes) {
        flat.push(node);
        walk(node.children);
      }
    };
    walk(tree);
    for (const cat of flat) {
      marketPages.push({ url: `${siteUrl}/marketplace/category/${cat.slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.6 });
    }
    const products = await MarketplaceProduct.find(liveProductFilter()).select("slug updatedAt").limit(5000).lean();
    for (const product of products) {
      marketPages.push({
        url: `${siteUrl}/marketplace/product/${product.slug}`,
        lastModified: product.updatedAt ? new Date(product.updatedAt) : now,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  } catch {
    /* database unavailable: keep the static marketplace entries */
  }

  /* Glossary: category hubs and terms with real content. Stub terms are noindex. */
  const glossaryPages: MetadataRoute.Sitemap = [];
  const glossaryCategoryPages: MetadataRoute.Sitemap = [];
  try {
    const { listPublishedTerms, isGlossaryTermIndexable } = await import("@/lib/glossary");
    const terms = await listPublishedTerms();
    const seenCategories = new Set<string>();
    for (const term of terms) {
      const categorySlug = glossaryCategorySlug(term.category);
      if (categorySlug && !seenCategories.has(categorySlug)) {
        seenCategories.add(categorySlug);
        glossaryCategoryPages.push({
          url: `${siteUrl}/glossary/category/${categorySlug}`,
          lastModified: now,
          changeFrequency: "weekly",
          priority: 0.6,
        });
      }
      if (!isGlossaryTermIndexable(term)) continue;
      glossaryPages.push({
        url: `${siteUrl}/glossary/${term.slug}`,
        lastModified: term.updatedAt ? new Date(term.updatedAt) : now,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  } catch {
    /* database unavailable: skip glossary entries */
  }

  /* Deals: active partner offers with a real description. */
  const dealPages: MetadataRoute.Sitemap = [];
  try {
    const { getActiveDeals, isDealIndexable } = await import("@/lib/affiliates");
    const deals = (await getActiveDeals()).filter((deal) => isDealIndexable(deal) && deal.slug);
    if (deals.length > 0) {
      dealPages.push({
        url: `${siteUrl}/deals`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
    for (const deal of deals) {
      dealPages.push({
        url: `${siteUrl}/deals/${deal.slug}`,
        lastModified: deal.updatedAt ? new Date(deal.updatedAt) : now,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
  } catch {
    /* database unavailable: skip deal entries */
  }

  return [
    ...staticPages,
    ...categoryPages,
    ...toolPages,
    ...postPages,
    ...tagPages,
    ...authorPages,
    ...marketPages,
    ...glossaryCategoryPages,
    ...glossaryPages,
    ...dealPages,
  ];
}
