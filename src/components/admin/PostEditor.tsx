"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  Check,
  Columns2,
  Copy,
  Eye,
  Loader2,
  PenLine,
  Plus,
  Save,
  Share2,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { ErrorNote, Input, Select } from "@/components/tools/ui";
import { renderMarkdown, slugify } from "@/lib/markdown";
import { POST_LAYOUTS, type PostFaq, type PostLayout } from "@/lib/blog-query";
import type { PostEngagement } from "@/lib/engagement";
import { parseVideoUrl } from "@/lib/video";
import EngagementEditor from "@/components/admin/EngagementEditor";
import type { AdminAffiliate, AdminPost } from "@/lib/serialize";

type PreviewMode = "write" | "split" | "preview";
type ToolOption = { slug: string; name: string; category: string };
type PostOption = { slug: string; title: string };

/** A small picture of each post layout for the design picker. */
function LayoutSwatch({ layout }: { layout: PostLayout }) {
  const line = "rounded-[2px] bg-slate-300";

  if (layout === "feature") {
    return (
      <span
        aria-hidden="true"
        className="flex h-11 w-16 shrink-0 flex-col justify-end gap-1 overflow-hidden rounded-md bg-slate-900 p-1.5"
      >
        <span className="h-1.5 w-4/5 rounded-[2px] bg-white/90" />
        <span className="h-1 w-3/5 rounded-[2px] bg-white/45" />
        <span className="h-1 w-2/3 rounded-[2px] bg-white/25" />
      </span>
    );
  }

  if (layout === "guide") {
    return (
      <span
        aria-hidden="true"
        className="flex h-11 w-16 shrink-0 gap-1 overflow-hidden rounded-md border border-slate-200 bg-white p-1.5"
      >
        <span className="flex w-4 flex-col gap-1">
          <span className={`h-1 w-full ${line}`} />
          <span className={`h-1 w-4/5 ${line}`} />
          <span className={`h-1 w-full ${line}`} />
        </span>
        <span className="flex flex-1 flex-col gap-1">
          <span className="h-1.5 w-3/4 rounded-[2px] bg-slate-500" />
          <span className={`h-1 w-full ${line}`} />
          <span className={`h-1 w-5/6 ${line}`} />
          <span className={`h-1 w-full ${line}`} />
        </span>
      </span>
    );
  }

  if (layout === "review") {
    return (
      <span
        aria-hidden="true"
        className="flex h-11 w-16 shrink-0 items-center gap-1 overflow-hidden rounded-md border border-amber-200 bg-amber-50/70 p-1.5"
      >
        <span className="flex flex-1 flex-col gap-1">
          <span className="h-1.5 w-full rounded-[2px] bg-slate-600" />
          <span className={`h-1 w-4/5 ${line}`} />
          <span className={`h-1 w-full ${line}`} />
        </span>
        <span className="h-full w-5 rounded-[3px] bg-amber-200" />
      </span>
    );
  }

  if (layout === "advertorial") {
    return (
      <span
        aria-hidden="true"
        className="flex h-11 w-16 shrink-0 flex-col gap-1 overflow-hidden rounded-md border border-slate-200 bg-white p-1.5"
      >
        <span className="h-1.5 w-full rounded-[2px] bg-slate-900" />
        <span className="mx-auto h-1.5 w-3/4 rounded-[2px] bg-slate-600" />
        <span className="flex flex-1 gap-1">
          <span className="flex flex-1 flex-col gap-1">
            <span className={`h-1 w-full ${line}`} />
            <span className={`h-1 w-5/6 ${line}`} />
            <span className={`h-1 w-full ${line}`} />
          </span>
          <span className="w-4 rounded-[3px] bg-brand-100 ring-1 ring-brand-200" />
        </span>
      </span>
    );
  }

  if (layout === "brief") {
    return (
      <span
        aria-hidden="true"
        className="flex h-11 w-16 shrink-0 flex-col justify-center gap-1 overflow-hidden rounded-md border border-slate-200 bg-white px-3"
      >
        <span className="h-1.5 w-3/4 rounded-[2px] bg-slate-600" />
        <span className={`h-1 w-full ${line}`} />
        <span className={`h-1 w-5/6 ${line}`} />
        <span className={`h-1 w-2/3 ${line}`} />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-11 w-16 shrink-0 flex-col items-center gap-1 overflow-hidden rounded-md border border-slate-200 bg-slate-50 p-1.5"
    >
      <span className="h-3 w-full rounded-[3px] bg-slate-300" />
      <span className="h-1.5 w-3/4 rounded-[2px] bg-slate-600" />
      <span className={`h-1 w-full ${line}`} />
      <span className={`h-1 w-5/6 ${line}`} />
    </span>
  );
}

/** Turns a stored ISO time into the value a datetime-local field expects. */
function toLocalInput(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export default function PostEditor({
  post,
  affiliates,
  tools = [],
  posts = [],
}: {
  post?: AdminPost;
  affiliates: AdminAffiliate[];
  tools?: ToolOption[];
  posts?: PostOption[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(post?.slug));
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [content, setContent] = useState(post?.content ?? "");
  const [coverImage, setCoverImage] = useState(post?.coverImage ?? "");
  const [tags, setTags] = useState((post?.tags ?? []).join(", "));
  const [affiliateId, setAffiliateId] = useState(post?.affiliateId ?? "");
  const [published, setPublished] = useState(post?.published ?? false);
  const [membersOnly, setMembersOnly] = useState(post?.membersOnly ?? false);
  const [minPlan, setMinPlan] = useState<"free" | "pro" | "premium">(post?.minPlan ?? "free");
  const [previewParagraphs, setPreviewParagraphs] = useState(post?.previewParagraphs ?? 2);
  const [scheduledAt, setScheduledAt] = useState(toLocalInput(post?.scheduledAt ?? ""));
  const [toolSlugs, setToolSlugs] = useState<string[]>(post?.toolSlugs ?? []);
  const [layout, setLayout] = useState<PostLayout>(post?.layout ?? "classic");
  const [sponsor, setSponsor] = useState(post?.sponsor ?? "");
  const [videoUrl, setVideoUrl] = useState(post?.videoUrl ?? "");
  const [engagements, setEngagements] = useState<PostEngagement[]>(post?.engagements ?? []);
  const [author, setAuthor] = useState(post?.author ?? "");
  const [authorBio, setAuthorBio] = useState(post?.authorBio ?? "");
  const [keyPointsText, setKeyPointsText] = useState((post?.keyPoints ?? []).join("\n"));
  const [faqs, setFaqs] = useState<PostFaq[]>(post?.faqs ?? []);
  const [series, setSeries] = useState(post?.series ?? "");
  const [seriesOrder, setSeriesOrder] = useState(
    post?.seriesOrder ? String(post.seriesOrder) : ""
  );
  const [connectedSlugs, setConnectedSlugs] = useState<string[]>(post?.connectedSlugs ?? []);
  const [mode, setMode] = useState<PreviewMode>("write");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [linkAffiliate, setLinkAffiliate] = useState("");
  const [copied, setCopied] = useState(false);

  const effectiveSlug = slugTouched ? slug : slugify(title);
  const previewHtml = useMemo(() => renderMarkdown(content), [content]);
  const previewToken = post?.previewToken ?? "";
  const scheduledDate = scheduledAt ? new Date(scheduledAt) : null;
  const scheduledFuture = Boolean(scheduledDate && scheduledDate.getTime() > Date.now());
  const toolName = (slugValue: string) =>
    tools.find((item) => item.slug === slugValue)?.name ?? slugValue;
  const postName = (slugValue: string) =>
    posts.find((item) => item.slug === slugValue)?.title ?? slugValue;
  const connectablePosts = posts.filter(
    (item) => item.slug !== post?.slug && !connectedSlugs.includes(item.slug)
  );

  const views: { value: PreviewMode; label: string; Icon: typeof Eye }[] = [
    { value: "write", label: "Write", Icon: PenLine },
    { value: "split", label: "Split", Icon: Columns2 },
    { value: "preview", label: "Preview", Icon: Eye },
  ];

  function insertAffiliateLink() {
    const affiliate = affiliates.find((item) => item.id === linkAffiliate);
    if (!affiliate) return;
    setContent((value) => `${value.trimEnd()}\n\n[${affiliate.name}](${affiliate.url})\n`);
  }

  function addTool(slugValue: string) {
    if (!slugValue) return;
    setToolSlugs((list) => (list.includes(slugValue) ? list : [...list, slugValue]));
  }

  async function copyPreviewLink() {
    if (!previewToken) return;
    const link = `${window.location.origin}/blog/preview/${previewToken}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt("Copy this preview link:", link);
    }
  }

  async function save() {
    setSaving(true);
    setError("");

    const payload = {
      title,
      slug: effectiveSlug,
      excerpt,
      content,
      coverImage,
      tags,
      published,
      membersOnly,
      minPlan,
      previewParagraphs,
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      toolSlugs,
      layout,
      sponsor,
      videoUrl,
      engagements,
      author,
      authorBio,
      keyPoints: keyPointsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      faqs: faqs
        .map((item) => ({ question: item.question.trim(), answer: item.answer.trim() }))
        .filter((item) => item.question && item.answer),
      series,
      seriesOrder: seriesOrder ? Number(seriesOrder) : 0,
      connectedSlugs,
      affiliateId: affiliateId || null,
    };

    try {
      const response = await fetch(post ? `/api/admin/posts/${post.id}` : "/api/admin/posts", {
        method: post ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Could not save the post.");
        return;
      }

      if (!post && data.post?.id) {
        router.push(`/admin/blog/${data.post.id}`);
        router.refresh();
        return;
      }

      router.push("/admin/blog");
      router.refresh();
    } catch {
      setError("Network error while saving. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {post ? "Edit post" : "New post"}
          </h1>
          <p className="mt-1 text-[12px] text-slate-500">
            {post ? `/blog/${post.slug}` : "Write in Markdown. The post saves straight to the database."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {post && (
            <Link href={`/admin/blog/${post.id}/results`} className="btn-secondary">
              <BarChart3 className="h-4 w-4" /> Results
            </Link>
          )}
          <button type="button" onClick={save} disabled={saving} className="btn-primary">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving…" : post ? "Save changes" : "Create post"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <Input
            label="Title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (!slugTouched) setSlug(slugify(event.target.value));
            }}
            placeholder="How to compress images without losing quality"
          />

          <Input
            label="Slug"
            value={effectiveSlug}
            onChange={(event) => {
              setSlugTouched(true);
              setSlug(event.target.value);
            }}
            placeholder="how-to-compress-images"
            hint={`Preview URL: /blog/${effectiveSlug || "your-post"}`}
          />

          <Input
            label="Excerpt"
            value={excerpt}
            onChange={(event) => setExcerpt(event.target.value)}
            placeholder="One or two sentences shown on the blog index."
            hint={`${excerpt.length}/320 characters. Left blank, it is generated from the content.`}
          />

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="label !mb-0" htmlFor="post-content">
                Content (Markdown)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Editor view">
                  {views.map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setMode(value)}
                      aria-pressed={mode === value}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                        mode === value
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" /> {label}
                    </button>
                  ))}
                </div>
                <select
                  value={linkAffiliate}
                  onChange={(event) => setLinkAffiliate(event.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-600"
                  aria-label="Select affiliate to link"
                >
                  <option value="">Affiliate link…</option>
                  {affiliates.map((affiliate) => (
                    <option key={affiliate.id} value={affiliate.id}>
                      {affiliate.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={insertAffiliateLink}
                  disabled={!linkAffiliate}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  Insert
                </button>
              </div>
            </div>

            {mode === "preview" ? (
              <div className="min-h-[420px] rounded-xl border border-slate-200 bg-white p-5">
                <div className="article" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                {!content.trim() && <p className="text-sm text-slate-400">Nothing to preview yet.</p>}
              </div>
            ) : mode === "split" ? (
              <div className="grid gap-3 lg:grid-cols-2">
                <textarea
                  id="post-content"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={22}
                  placeholder={"## A heading\n\nSome **bold** text and a [link](https://example.com).\n\n- First point\n- Second point"}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white p-4 font-mono text-[13px] leading-6 text-slate-800 outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
                />
                <div className="max-h-[640px] min-h-[420px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4">
                  <div className="article" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                  {!content.trim() && <p className="text-sm text-slate-400">Nothing to preview yet.</p>}
                </div>
              </div>
            ) : (
              <textarea
                id="post-content"
                value={content}
                onChange={(event) => setContent(event.target.value)}
                rows={22}
                placeholder={"## A heading\n\nSome **bold** text and a [link](https://example.com).\n\n- First point\n- Second point"}
                className="w-full resize-y rounded-xl border border-slate-200 bg-white p-4 font-mono text-[13px] leading-6 text-slate-800 outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
              />
            )}
            <p className="mt-1.5 text-[11px] text-slate-400">
              Supports headings, lists, links, images, bold, italic, quotes and code blocks. The
              live preview updates as you type.
            </p>
          </div>

          <EngagementEditor engagements={engagements} onChange={setEngagements} />
        </div>

        <aside className="space-y-4">
          <div className="card p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Publishing</p>

            <label className="mt-3 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="text-[13px] text-slate-700">Published</span>
              <button
                type="button"
                role="switch"
                aria-checked={published}
                aria-label="Published"
                onClick={() => setPublished((value) => !value)}
                className={`relative h-5 w-9 rounded-full transition ${published ? "bg-emerald-500" : "bg-slate-200"}`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                    published ? "left-4.5" : "left-0.5"
                  }`}
                />
              </button>
            </label>
            <p className="mt-2 text-[11px] leading-5 text-slate-400">
              Drafts stay hidden from the public blog. Use the private preview link below to check
              a draft before it goes live.
            </p>

            <div className="mt-3">
              <Input
                label="Schedule for later"
                type="datetime-local"
                value={scheduledAt}
                onChange={(event) => setScheduledAt(event.target.value)}
                hint={
                  scheduledFuture && scheduledDate
                    ? `The post goes live on its own at ${scheduledDate.toLocaleString()}.`
                    : "Optional. Leave it empty to publish at once."
                }
              />
            </div>

            <label className="mt-3 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="text-[13px] text-slate-700">Members only</span>
              <button
                type="button"
                role="switch"
                aria-checked={membersOnly}
                aria-label="Members only"
                onClick={() => setMembersOnly((value) => !value)}
                className={`relative h-5 w-9 rounded-full transition ${membersOnly ? "bg-slate-900" : "bg-slate-200"}`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                    membersOnly ? "left-4.5" : "left-0.5"
                  }`}
                />
              </button>
            </label>
            <p className="mt-2 text-[11px] leading-5 text-slate-400">
              Readers without the right plan see a blurred preview and a sign-in card.
            </p>

            {membersOnly && (
              <div className="mt-3 space-y-3">
                <Select
                  label="Who can read the full post"
                  value={minPlan}
                  onChange={(event) => setMinPlan(event.target.value as "free" | "pro" | "premium")}
                  options={[
                    { value: "free", label: "Any signed-in member" },
                    { value: "pro", label: "Pro members and higher" },
                    { value: "premium", label: "Premium members" },
                  ]}
                />
                <Select
                  label="Free preview"
                  value={String(previewParagraphs)}
                  onChange={(event) => setPreviewParagraphs(Number(event.target.value))}
                  options={[
                    { value: "0", label: "Blur the whole post" },
                    { value: "1", label: "First paragraph" },
                    { value: "2", label: "First 2 paragraphs" },
                    { value: "3", label: "First 3 paragraphs" },
                    { value: "4", label: "First 4 paragraphs" },
                    { value: "5", label: "First 5 paragraphs" },
                  ]}
                />
              </div>
            )}

            <div className="mt-4 border-t border-slate-100 pt-3">
              {previewToken ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Preview links
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/blog/preview/${previewToken}`}
                      target="_blank"
                      className="flex min-w-0 flex-1 items-center gap-1 truncate rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-500 hover:text-brand-600"
                    >
                      Private preview link →
                    </Link>
                    <button
                      type="button"
                      onClick={copyPreviewLink}
                      className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
                      aria-label="Copy private preview link"
                      title="Copy private preview link"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {copied && <p className="text-[11px] text-emerald-700">Preview link copied.</p>}
                  {post?.published && (
                    <Link
                      href={`/blog/${post.slug}`}
                      target="_blank"
                      className="block truncate rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-500 hover:text-brand-600"
                    >
                      {scheduledFuture ? "See the live post page →" : "View live post →"}
                    </Link>
                  )}
                  <p className="text-[11px] leading-5 text-slate-400">
                    The preview link works without a sign-in and is hidden from search engines.
                  </p>
                </div>
              ) : (
                <p className="text-[11px] leading-5 text-slate-400">
                  Save the post to get a private preview link you can send to a reviewer.
                </p>
              )}
            </div>
          </div>

          <div className="card p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Design layout
            </p>
            <p className="mt-1 text-[11px] leading-5 text-slate-400">
              Pick the page design for this post. It does not change the text.
            </p>
            <div className="mt-3 space-y-2" role="radiogroup" aria-label="Post layout">
              {POST_LAYOUTS.map((item) => {
                const active = layout === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setLayout(item.id)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-brand-300 bg-brand-50/60 ring-1 ring-brand-200"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <LayoutSwatch layout={item.id} />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-semibold text-slate-900">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-5 text-slate-500">
                        {item.summary}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {layout === "advertorial" && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <Input
                  label="Sponsor or partner name"
                  value={sponsor}
                  onChange={(event) => setSponsor(event.target.value)}
                  placeholder="Acme Studio"
                  hint="Shown in the top strip: Sponsored content from Acme Studio. Left blank, it says a TryTools partner."
                />
              </div>
            )}
          </div>

          <div className="card space-y-3 p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Details</p>
            <Input
              label="Author name"
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              placeholder="TryTools Team"
              hint="Shown on the post and on the author page."
            />
            <Input
              label="Author bio"
              value={authorBio}
              onChange={(event) => setAuthorBio(event.target.value)}
              placeholder="Writes guides about simple browser tools."
              hint="Optional. Shown in the author box and on /blog/author/…"
            />
            <Input
              label="Cover image URL"
              value={coverImage}
              onChange={(event) => setCoverImage(event.target.value)}
              placeholder="https://…"
            />
            <Input
              label="Video URL"
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              hint={
                videoUrl.trim() && !parseVideoUrl(videoUrl)
                  ? "This link is not supported. Use YouTube, Vimeo or a direct .mp4 or .webm link."
                  : "Optional. YouTube, Vimeo or a direct .mp4/.webm link. Shown after the cover image."
              }
            />
            <Input
              label="Tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="productivity, images"
              hint="Comma separated, up to 8. Each tag gets a page at /blog/tag/…"
            />
            <Select
              label="Featured affiliate card"
              value={affiliateId}
              onChange={(event) => setAffiliateId(event.target.value)}
              options={[
                { value: "", label: "None" },
                ...affiliates.map((affiliate) => ({ value: affiliate.id, label: affiliate.name })),
              ]}
            />
            <p className="text-[11px] leading-5 text-slate-400">
              The featured offer appears as a sponsored card inside the post.
            </p>
          </div>

          <div className="card space-y-2 p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Tools in this guide
            </p>
            <select
              value=""
              onChange={(event) => addTool(event.target.value)}
              className="field"
              aria-label="Add a tool to this post"
            >
              <option value="">Add a tool…</option>
              {tools.map((tool) => (
                <option key={tool.slug} value={tool.slug}>
                  {tool.name} · {tool.category}
                </option>
              ))}
            </select>
            {toolSlugs.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {toolSlugs.map((slugValue) => (
                  <span
                    key={slugValue}
                    className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 ring-1 ring-brand-100 ring-inset"
                  >
                    {toolName(slugValue)}
                    <button
                      type="button"
                      onClick={() => setToolSlugs((list) => list.filter((item) => item !== slugValue))}
                      aria-label={`Remove ${toolName(slugValue)}`}
                      className="rounded-full p-0.5 hover:bg-brand-100"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-[11px] leading-5 text-slate-400">
              Shown on the post and on each tool page. Links to /tools/… in the post text are added
              on save.
            </p>
          </div>

          <div className="card space-y-3 p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Key points and FAQ
            </p>
            <div>
              <label className="label" htmlFor="post-key-points">
                Key points (one per line)
              </label>
              <textarea
                id="post-key-points"
                value={keyPointsText}
                onChange={(event) => setKeyPointsText(event.target.value)}
                rows={4}
                placeholder={"Compress many images in one step\nNo upload leaves your device"}
                className="field resize-y text-[12.5px] leading-5"
              />
              <p className="mt-1 text-[11px] leading-5 text-slate-400">
                Up to 6 short points shown in a box at the top of the post.
              </p>
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  FAQ
                </p>
                <button
                  type="button"
                  onClick={() => setFaqs((list) => [...list, { question: "", answer: "" }])}
                  disabled={faqs.length >= 10}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" /> Add question
                </button>
              </div>
              {faqs.length === 0 && (
                <p className="text-[11px] leading-5 text-slate-400">
                  Optional. Questions appear at the end of the post and in search results.
                </p>
              )}
              {faqs.map((faq, index) => (
                <div key={index} className="space-y-1.5 rounded-xl border border-slate-200 p-2.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      value={faq.question}
                      onChange={(event) =>
                        setFaqs((list) =>
                          list.map((item, i) =>
                            i === index ? { ...item, question: event.target.value } : item
                          )
                        )
                      }
                      placeholder={`Question ${index + 1}`}
                      aria-label={`FAQ question ${index + 1}`}
                      className="field !py-1.5 text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() => setFaqs((list) => list.filter((_, i) => i !== index))}
                      aria-label={`Remove FAQ ${index + 1}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <textarea
                    value={faq.answer}
                    onChange={(event) =>
                      setFaqs((list) =>
                        list.map((item, i) =>
                          i === index ? { ...item, answer: event.target.value } : item
                        )
                      )
                    }
                    rows={2}
                    placeholder="Answer"
                    aria-label={`FAQ answer ${index + 1}`}
                    className="field resize-y !py-1.5 text-[12px] leading-5"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="card space-y-3 p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Blog network
            </p>
            <Input
              label="Series name"
              value={series}
              onChange={(event) => setSeries(event.target.value)}
              placeholder="Simple image guides"
              hint="Posts with the same series name link to each other as parts."
            />
            <Input
              label="Part number"
              type="number"
              min={0}
              value={seriesOrder}
              onChange={(event) => setSeriesOrder(event.target.value)}
              placeholder="1"
              hint="Leave empty when the post is not part of a series."
            />
            <div className="border-t border-slate-100 pt-3">
              <label className="label" htmlFor="post-connections">
                Connected posts
              </label>
              <select
                id="post-connections"
                value=""
                onChange={(event) => {
                  const value = event.target.value;
                  if (value) {
                    setConnectedSlugs((list) => (list.includes(value) ? list : [...list, value]));
                  }
                }}
                className="field !py-2 text-[12px]"
              >
                <option value="">Add a connected post…</option>
                {connectablePosts.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.title}
                  </option>
                ))}
              </select>
              {connectedSlugs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {connectedSlugs.map((slugValue) => (
                    <span
                      key={slugValue}
                      className="inline-flex max-w-full items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                    >
                      <span className="truncate">{postName(slugValue)}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedSlugs((list) => list.filter((item) => item !== slugValue))
                        }
                        aria-label={`Remove connection to ${postName(slugValue)}`}
                        className="rounded-full p-0.5 hover:bg-slate-200"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
                Connections work both ways and show on the post, the topic map and in search data.
                Manage the whole map on the{" "}
                <Link href="/admin/network" className="font-medium text-brand-600 hover:underline">
                  Blog network
                </Link>{" "}
                page.
              </p>
            </div>
          </div>

          <button type="button" onClick={save} disabled={saving} className="btn-secondary w-full">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            {post ? "Save changes" : "Create post"}
          </button>
        </aside>
      </div>
    </div>
  );
}
