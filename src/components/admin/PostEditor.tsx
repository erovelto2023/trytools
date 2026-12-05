"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, Loader2, Save, Wand2 } from "lucide-react";
import { ErrorNote, Input, Select, TextArea } from "@/components/tools/ui";
import { renderMarkdown, slugify } from "@/lib/markdown";
import type { AdminAffiliate, AdminPost } from "@/lib/serialize";

export default function PostEditor({
  post,
  affiliates,
}: {
  post?: AdminPost;
  affiliates: AdminAffiliate[];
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
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [linkAffiliate, setLinkAffiliate] = useState("");

  const effectiveSlug = slugTouched ? slug : slugify(title);
  const previewHtml = useMemo(() => renderMarkdown(content), [content]);

  function insertAffiliateLink() {
    const affiliate = affiliates.find((item) => item.id === linkAffiliate);
    if (!affiliate) return;
    setContent((value) => `${value.trimEnd()}\n\n[${affiliate.name}](${affiliate.url})\n`);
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
            {post ? `/blog/${post.slug}` : "Write in Markdown — it saves straight to MongoDB."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreview((value) => !value)}
            className="btn-secondary"
          >
            <Eye className="h-4 w-4" /> {preview ? "Edit" : "Preview"}
          </button>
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
            hint={`${excerpt.length}/320 characters — left blank, it is generated from the content.`}
          />

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="label !mb-0">Content (Markdown)</label>
              <div className="flex items-center gap-1.5">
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

            {preview ? (
              <div className="min-h-[420px] rounded-xl border border-slate-200 bg-white p-5">
                <div className="article" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                {!content.trim() && <p className="text-sm text-slate-400">Nothing to preview yet.</p>}
              </div>
            ) : (
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                rows={22}
                placeholder={"## A heading\n\nSome **bold** text and a [link](https://example.com).\n\n- First point\n- Second point"}
                className="w-full resize-y rounded-xl border border-slate-200 bg-white p-4 font-mono text-[13px] leading-6 text-slate-800 outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
              />
            )}
            <p className="mt-1.5 text-[11px] text-slate-400">
              Supports headings, lists, links, images, bold, italic, quotes and code blocks.
            </p>
          </div>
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
              Drafts stay hidden from the public blog but can be previewed here.
            </p>

            {post && (
              <Link
                href={`/blog/${post.slug}`}
                target="_blank"
                className="mt-3 block truncate rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-500 hover:text-brand-600"
              >
                {post.published ? "View live post →" : "Preview draft →"}
              </Link>
            )}
          </div>

          <div className="card space-y-3 p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Details</p>
            <Input
              label="Cover image URL"
              value={coverImage}
              onChange={(event) => setCoverImage(event.target.value)}
              placeholder="https://…"
            />
            <Input
              label="Tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="productivity, images"
              hint="Comma separated, up to 8."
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

          <button type="button" onClick={save} disabled={saving} className="btn-secondary w-full">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            {post ? "Save changes" : "Create post"}
          </button>
        </aside>
      </div>
    </div>
  );
}
