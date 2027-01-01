import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Lock, LogIn, Network, UserPlus, Wrench } from "lucide-react";
import AffiliateCard from "@/components/AffiliateCard";
import FloatingAd from "@/components/FloatingAd";
import AdvertisementCard from "@/components/AdvertisementCard";
import PostCard from "@/components/PostCard";
import BlogSubscribe from "@/components/BlogSubscribe";
import ShareButtons from "@/components/ShareButtons";
import PostHeader from "@/components/blog/PostHeader";
import PostBodyFrame from "@/components/blog/PostBodyFrame";
import AdvertorialPromo from "@/components/blog/AdvertorialPromo";
import PostVideo from "@/components/blog/PostVideo";
import EngagementWidget from "@/components/blog/EngagementWidget";
import ReadingProgress from "@/components/blog/ReadingProgress";
import PrintButton from "@/components/blog/PrintButton";
import SavePostButton from "@/components/blog/SavePostButton";
import KeyPoints from "@/components/blog/KeyPoints";
import SeriesNav from "@/components/blog/SeriesNav";
import FaqSection from "@/components/blog/FaqSection";
import AdjacentPosts from "@/components/blog/AdjacentPosts";
import AuthorBox from "@/components/blog/AuthorBox";
import HelpfulBox from "@/components/blog/HelpfulBox";
import Comments from "@/components/blog/Comments";
import PostToolEmbed, { type EmbedTool } from "@/components/blog/PostToolEmbed";
import { stripQuizAnswers } from "@/lib/engagement";
import { ToolIcon } from "@/components/ToolIcon";
import {
  getAdjacentPosts,
  getInlineAffiliate,
  getNetworkPosts,
  getPostBySlug,
  getRelatedPosts,
  recordLockedView,
  recordPostRead,
} from "@/lib/blog";
import { hasExplicitConnection, networkNeighbors } from "@/lib/blog-network";
import { getInlineAdvertisements } from "@/lib/ads";
import { getFloatingAffiliates } from "@/lib/affiliates";
import { extractHeadings, readingTime, renderMarkdown } from "@/lib/markdown";
import { getCurrentUserRecord } from "@/lib/auth";
import { splitPostContent } from "@/lib/blog-preview";
import { authorSlug, canReadPost, clampPostLayout, clampReaderPlan } from "@/lib/blog-query";
import { plans } from "@/lib/plans";
import { getTool, popularTools, type Tool } from "@/lib/tools";
import { getSavedPostSlugs } from "@/lib/blog-saved";
import { getHelpfulCounts } from "@/lib/helpful";
import {
  accessFor,
  getToolAccessMap,
  getToolExportMapCached,
  lowestPlanFor,
} from "@/lib/tool-access";
import { blockedFor, exportRuleFor } from "@/lib/tool-exports";

export const dynamic = "force-dynamic";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Post not found" };

  const image = post.coverImage || "/og.jpg";
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      siteName: "TryTools",
      url: `/blog/${post.slug}`,
      title: post.title,
      description: post.excerpt,
      images: [image],
      publishedTime: post.createdAt,
      modifiedTime: post.updatedAt,
      authors: [post.author],
      tags: post.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      images: [image],
    },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const viewer = await getCurrentUserRecord();
  const reader = viewer
    ? { signedIn: true, plan: clampReaderPlan(viewer.plan), role: viewer.role }
    : null;
  const admin = viewer?.role === "admin";
  const currentPlan = viewer?.plan ?? "free";
  const requiredPlan = clampReaderPlan(post.minPlan);
  const requiredPlanName = plans[requiredPlan].name;

  // A locked post sends only the free preview to the browser.
  const partition = splitPostContent(post.content, {
    membersOnly: post.membersOnly,
    previewParagraphs: post.previewParagraphs,
  });
  const allowed = canReadPost(post, reader);
  const restricted = !allowed && partition.locked;

  // Count a full read only when the reader can see the whole post. Admin views are not counted.
  if (!admin) {
    if (restricted) await recordLockedView(slug);
    else await recordPostRead(slug, Boolean(viewer));
  }

  const tools = post.toolSlugs
    .map((toolSlug) => getTool(toolSlug))
    .filter((tool): tool is Tool => tool !== undefined && tool.status !== "retired")
    .slice(0, 6);

  const [affiliate, inlineAdvertisements, related, helpful, savedInitial, networkPosts, adjacent, floatingAffiliates, accessMaps] =
    await Promise.all([
      restricted ? Promise.resolve(null) : getInlineAffiliate(post.affiliateId),
      restricted ? Promise.resolve([]) : getInlineAdvertisements(),
      getRelatedPosts(post, 3),
      getHelpfulCounts(post.slug),
      viewer ? getSavedPostSlugs(viewer.id).then((list) => list.includes(post.slug)) : false,
      restricted ? Promise.resolve([]) : getNetworkPosts(),
                getAdjacentPosts(post.slug),
      restricted ? Promise.resolve([]) : getFloatingAffiliates("post"),
      !restricted && tools.length > 0
        ? Promise.all([getToolAccessMap(), getToolExportMapCached()])
        : Promise.resolve(null),
    ]);

  // The first linked tool can run right inside the post.
  let embedTool: EmbedTool | null = null;
  const firstTool = tools[0];
  if (!restricted && firstTool && accessMaps) {
    const [accessMap, exportMap] = accessMaps;
    const access = accessFor(accessMap, firstTool.slug);
    const required = lowestPlanFor(access);
    const saveRule = exportRuleFor(exportMap, firstTool.slug);
    const saveBlocked = blockedFor(saveRule, currentPlan, Boolean(viewer));
    embedTool = {
      slug: firstTool.slug,
      name: firstTool.name,
      description: firstTool.description,
      icon: firstTool.icon,
      open: required !== null && access.includes(currentPlan),
      lockedLabel:
        required === null
          ? "Temporarily unavailable"
          : required === "free"
            ? "Members only"
            : `${plans[required].name} members`,
      saveAllowed: saveBlocked === null,
      saveBlocked,
      needsPro: !saveRule.free,
    };
  }

  // Blog network: parts of a series, manual connections and related posts.
  const networkNodes = networkPosts.map((item) => ({
    slug: item.slug,
    title: item.title,
    tags: item.tags,
    toolSlugs: item.toolSlugs,
    series: item.series,
    connectedSlugs: item.connectedSlugs,
  }));
  const networkBySlug = new Map(networkPosts.map((item) => [item.slug, item]));
  const neighbors = restricted ? [] : networkNeighbors(post.slug, networkNodes);
  const autoNeighbors = neighbors
    .filter(
      (item) =>
        !item.kinds.includes("connected") && !related.some((rel) => rel.slug === item.slug)
    )
    .slice(0, 4)
    .map((item) => networkBySlug.get(item.slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const seriesName = post.series.trim();
  const seriesParts =
    !restricted && seriesName
      ? networkPosts
          .filter(
            (item) =>
              item.slug !== post.slug &&
              item.series.trim().toLowerCase() === seriesName.toLowerCase()
          )
          .map((item) => ({ slug: item.slug, title: item.title, order: item.seriesOrder }))
      : [];
  const connectedExplicitSlugs = networkPosts
    .filter((item) =>
      hasExplicitConnection(
        {
          slug: post.slug,
          title: post.title,
          tags: post.tags,
          toolSlugs: post.toolSlugs,
          series: post.series,
          connectedSlugs: post.connectedSlugs,
        },
        {
          slug: item.slug,
          title: item.title,
          tags: item.tags,
          toolSlugs: item.toolSlugs,
          series: item.series,
          connectedSlugs: item.connectedSlugs,
        }
      )
    )
    .map((item) => item.slug);
  const connectedPosts = connectedExplicitSlugs
    .map((itemSlug) => networkBySlug.get(itemSlug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const visibleMarkdown = restricted ? partition.preview : post.content;
  const html = renderMarkdown(visibleMarkdown);
  const headings = extractHeadings(visibleMarkdown);
  const layout = clampPostLayout(post.layout);
  const publicEngagements = stripQuizAnswers(post.engagements);

  const date = new Date(post.createdAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const updatedDate = new Date(post.updatedAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const postPath = `/blog/${post.slug}`;
  const postUrl = `${siteUrl}${postPath}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    image: [post.coverImage ? post.coverImage : `${siteUrl}/og.jpg`],
    datePublished: post.createdAt,
    dateModified: post.updatedAt,
    author: (() => {
      const slugPart = authorSlug(post.author || "");
      return {
        "@type": "Person",
        name: post.author || "TryTools Team",
        ...(slugPart ? { url: `${siteUrl}/blog/author/${slugPart}` } : {}),
      };
    })(),
    publisher: {
      "@type": "Organization",
      name: "TryTools",
      logo: { "@type": "ImageObject", url: `${siteUrl}/og.jpg` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": postUrl },
    url: postUrl,
    keywords: post.tags.join(", "),
    isAccessibleForFree: !post.membersOnly,
    ...(seriesName
      ? {
          isPartOf: {
            "@type": "CreativeWorkSeries",
            name: seriesName,
            ...(post.seriesOrder > 0 ? { position: post.seriesOrder } : {}),
          },
        }
      : {}),
    ...(connectedPosts.length > 0
      ? {
          relatedLink: [
            ...connectedPosts.map((item) => `${siteUrl}/blog/${item.slug}`),
            `${siteUrl}/blog/network`,
          ],
        }
      : {}),
  };

  const faqJsonLd =
    !restricted && post.faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: post.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }
      : null;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${siteUrl}/blog` },
      { "@type": "ListItem", position: 3, name: post.title, item: postUrl },
    ],
  };

  const signedInWithoutPlan = Boolean(reader) && !allowed;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c") }}
      />
      <ReadingProgress />
      <article>
        <PostHeader
          post={post}
          layout={layout}
          date={date}
          updatedDate={updatedDate}
          views={post.views}
          tagsAsLinks
        />

        <PostBodyFrame
          layout={layout}
          headings={headings}
          guideMeta={{ author: post.author, date, readingTime: readingTime(post.content) }}
          promo={
            layout === "advertorial" ? (
              <AdvertorialPromo
                tools={tools.slice(0, 4).map((tool) => ({
                  slug: tool.slug,
                  name: tool.name,
                  description: tool.description,
                }))}
              />
            ) : undefined
          }
        >
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <SavePostButton
              postSlug={post.slug}
              signedIn={Boolean(reader)}
              initialSaved={savedInitial}
            />
            {!restricted && <PrintButton />}
          </div>

          {!restricted && seriesName && (
            <SeriesNav
              series={seriesName}
              current={{ slug: post.slug, title: post.title, order: post.seriesOrder }}
              others={seriesParts}
            />
          )}

          {post.videoUrl && (
            <div className="mb-8">
              <PostVideo url={post.videoUrl} title={post.title} />
            </div>
          )}

          {!restricted && <KeyPoints points={post.keyPoints} />}

          {restricted && partition.preview ? (
            <div className="relative">
              <div className="article" dangerouslySetInnerHTML={{ __html: html }} />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-linear-to-b from-transparent to-white" />
            </div>
          ) : (
            <div className="article" dangerouslySetInnerHTML={{ __html: html }} />
          )}

          {!restricted && post.faqs.length > 0 && <FaqSection faqs={post.faqs} />}

          {restricted && (
            <div className="relative mt-6 overflow-hidden rounded-2xl">
              <div
                aria-hidden="true"
                className="pointer-events-none min-h-[360px] space-y-4 bg-white p-1 select-none blur-[5px]"
              >
                <div className="h-6 w-2/3 rounded-md bg-slate-300" />
                <div className="h-3.5 w-full rounded bg-slate-200" />
                <div className="h-3.5 w-11/12 rounded bg-slate-200" />
                <div className="h-3.5 w-full rounded bg-slate-200" />
                <div className="h-3.5 w-4/5 rounded bg-slate-200" />
                <div className="mt-8 h-6 w-1/2 rounded-md bg-slate-300" />
                <div className="h-3.5 w-full rounded bg-slate-200" />
                <div className="h-3.5 w-10/12 rounded bg-slate-200" />
                <div className="h-3.5 w-full rounded bg-slate-200" />
                <div className="h-3.5 w-3/4 rounded bg-slate-200" />
              </div>

              <div className="absolute inset-0 flex items-center justify-center bg-linear-to-b from-white/40 via-white/85 to-white px-3">
                <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
                  <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <Lock className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {signedInWithoutPlan ? (
                    <>
                      <h2 className="mt-3 text-lg font-semibold tracking-tight text-slate-900">
                        {requiredPlan === "free"
                          ? "Members only"
                          : `This guide is for ${requiredPlanName} members`}
                      </h2>
                      <p className="mt-1.5 text-sm leading-6 text-slate-600">
                        Your plan is {plans[currentPlan].name}. Upgrade to {requiredPlanName} to read
                        the rest of this article.
                      </p>
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        <Link href="/pricing" className="btn-primary">
                          See plans and upgrade <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 className="mt-3 text-lg font-semibold tracking-tight text-slate-900">
                        {requiredPlan === "free" ? "Members only" : `${requiredPlanName} members only`}
                      </h2>
                      <p className="mt-1.5 text-sm leading-6 text-slate-600">
                        {requiredPlan === "free"
                          ? "Sign in with a free account to read the rest of this article."
                          : `This guide is for ${requiredPlanName} members. Sign in to read the rest.`}
                      </p>
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        <Link
                          href={`/login?next=${encodeURIComponent(postPath)}`}
                          className="btn-primary"
                        >
                          <LogIn className="h-4 w-4" aria-hidden="true" /> Sign in
                        </Link>
                        {requiredPlan === "free" ? (
                          <Link
                            href={`/register?next=${encodeURIComponent(postPath)}`}
                            className="btn-secondary"
                          >
                            <UserPlus className="h-4 w-4" aria-hidden="true" /> Create free account
                          </Link>
                        ) : (
                          <Link href="/pricing" className="btn-secondary">
                            See plans
                          </Link>
                        )}
                      </div>
                      {requiredPlan !== "free" && (
                        <p className="mt-3 text-[11px] leading-5 text-slate-400">
                          {requiredPlan === "premium"
                            ? "Premium includes everything in Pro and the full AI studio."
                            : "Pro opens the producer toolkit. Premium includes everything in Pro."}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {!restricted && embedTool && (
            <PostToolEmbed tool={embedTool} />
          )}

          {!restricted && publicEngagements.length > 0 && (
            <EngagementWidget postSlug={post.slug} engagements={publicEngagements} />
          )}

          {!restricted && (
            <HelpfulBox
              slug={post.slug}
              initialYes={helpful.yes}
              initialNo={helpful.no}
            />
          )}

          {!restricted && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6 print:hidden">
              <ShareButtons path={postPath} title={post.title} />
            </div>
          )}

          {tools.length > 0 && (
            <section aria-labelledby="post-tools" className="mt-10 print:hidden">
              <h2
                id="post-tools"
                className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900"
              >
                <Wrench className="h-4 w-4 text-brand-500" aria-hidden="true" /> Tools in this guide
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {tools.map((tool) => (
                  <Link
                    key={tool.slug}
                    href={`/tools/${tool.slug}`}
                    className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-sm"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                      <ToolIcon name={tool.icon} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-slate-900 group-hover:text-brand-700">
                        {tool.name}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[12px] leading-5 text-slate-500">
                        {tool.description}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {!restricted && (connectedPosts.length > 0 || autoNeighbors.length > 0) && (
            <section aria-labelledby="post-network" className="mt-10 print:hidden">
              <h2
                id="post-network"
                className="flex flex-wrap items-center justify-between gap-2 text-base font-semibold tracking-tight text-slate-900"
              >
                <span className="flex items-center gap-2">
                  <Network className="h-4 w-4 text-brand-500" aria-hidden="true" /> Connected posts
                </span>
                <Link
                  href="/blog/network"
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:underline"
                >
                  Topic map <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </h2>
              <div className="mt-3 space-y-4">
                {connectedPosts.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Linked by the editor
                    </p>
                    <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                      {connectedPosts.map((item) => (
                        <li key={item.slug}>
                          <Link
                            href={`/blog/${item.slug}`}
                            className="block rounded-xl border border-brand-100 bg-brand-50/40 px-3.5 py-2.5 text-[13px] font-medium text-slate-800 transition hover:border-brand-200 hover:bg-brand-50"
                          >
                            {item.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {autoNeighbors.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Related by topic, tool or series
                    </p>
                    <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                      {autoNeighbors.map((item) => (
                        <li key={item.slug}>
                          <Link
                            href={`/blog/${item.slug}`}
                            className="block rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[13px] text-slate-700 transition hover:border-brand-200 hover:text-brand-700"
                          >
                            {item.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}

          {!restricted && inlineAdvertisements.length > 0 && (
            <div className="print:hidden">
              <AdvertisementCard advertisements={inlineAdvertisements} />
            </div>
          )}
          {!restricted && affiliate && (
            <div className="print:hidden">
              <AffiliateCard affiliate={affiliate} />
            </div>
          )}

          <div className="mt-12 rounded-2xl bg-slate-900 p-6 print:hidden">
            <h2 className="text-lg font-semibold text-white">Try it for yourself</h2>
            <p className="mt-1 text-[13px] leading-6 text-slate-300">
              Every tool runs in your browser. Free tools need no sign-up; paid tools come with a
              membership. No uploads.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {popularTools().slice(0, 3).map((tool) => (
                <Link
                  key={tool.slug}
                  href={`/tools/${tool.slug}`}
                  className="rounded-lg bg-white/10 px-3 py-2 text-[12px] font-medium text-white transition hover:bg-white/20"
                >
                  {tool.name}
                </Link>
              ))}
              <Link
                href="/tools"
                className="flex items-center gap-1 rounded-lg bg-white px-3 py-2 text-[12px] font-semibold text-slate-900 transition hover:bg-slate-100"
              >
                All tools <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-6 print:hidden">
            <BlogSubscribe source={`post:${post.slug}`} />
          </div>

          {!restricted && <AuthorBox author={post.author} bio={post.authorBio} />}

          {!restricted && <Comments postSlug={post.slug} signedIn={Boolean(reader)} />}
        </PostBodyFrame>

        <AdjacentPosts prev={adjacent.prev} next={adjacent.next} />

        {related.length > 0 && (
          <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-6 print:hidden">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Keep reading</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {related.map((item) => (
                <PostCard key={item.id} post={item} />
              ))}
            </div>
          </div>
        )}
      </article>

      <FloatingAd affiliates={floatingAffiliates} />
    </>
  );
}
