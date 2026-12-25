import type { MetadataRoute } from "next";
import { categories, tools } from "@/lib/tools";
import { getAllLivePosts } from "@/lib/blog";
import { authorSlug, collectTags } from "@/lib/blog-query";
import { redirectForTool } from "@/lib/tool-redirects";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const posts = await getAllLivePosts().catch(() => []);
  const tags = collectTags(posts);

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/tools`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteUrl}/habits`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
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

  return [
    ...staticPages,
    ...categoryPages,
    ...toolPages,
    ...postPages,
    ...tagPages,
    ...authorPages,
  ];
}
