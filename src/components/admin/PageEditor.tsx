"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  ExternalLink,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Smartphone,
  Trash2,
} from "lucide-react";
import ImageField from "@/components/admin/ImageField";
import { ErrorNote, Input, Segmented, Select, TextArea, Toggle } from "@/components/tools/ui";
import {
  PAGE_BLOCK_DESCRIPTIONS,
  PAGE_BLOCK_LABELS,
  PAGE_BLOCK_TYPES,
  createBlockId,
  newBlock,
  type AdminPage,
  type PageBlock,
  type PageBlockType,
  type PageDraft,
  type PageItem,
  type PageTheme,
} from "@/lib/pages";

type Tab = "content" | "design" | "code";

function toDraft(page: AdminPage): PageDraft {
  return {
    title: page.title,
    slug: page.slug,
    status: page.status,
    mode: page.mode,
    blocks: page.blocks,
    html: page.html,
    headCode: page.headCode,
    bodyCode: page.bodyCode,
    metaTitle: page.metaTitle,
    metaDescription: page.metaDescription,
    ogImage: page.ogImage,
    theme: page.theme,
    accent: page.accent,
    noindex: page.noindex,
  };
}

function emptyItem(): PageItem {
  return { title: "", description: "", icon: "", quote: "", name: "", role: "", question: "", answer: "" };
}

function blockSummary(block: PageBlock): string {
  const first = block.headline || block.heading || block.content || block.html || "";
  const text = first.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text.slice(0, 90) || "Empty block";
}

function IconButton({
  label,
  onClick,
  children,
  danger = false,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-md p-1.5 text-slate-400 transition disabled:opacity-30 ${
        danger ? "hover:bg-rose-50 hover:text-rose-600" : "hover:bg-slate-100 hover:text-slate-700"
      }`}
    >
      {children}
    </button>
  );
}

function UrlField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  return (
    <Input
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="https://groovesell.com/…"
      hint={hint ?? "GrooveSell order form link, any https link, or #anchor"}
    />
  );
}

function ItemsEditor({
  kind,
  items,
  onChange,
}: {
  kind: "features" | "testimonials" | "faq";
  items: PageItem[];
  onChange: (items: PageItem[]) => void;
}) {
  const noun = kind === "features" ? "card" : kind === "faq" ? "question" : "quote";

  function patch(index: number, value: Partial<PageItem>) {
    onChange(items.map((item, position) => (position === index ? { ...item, ...value } : item)));
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="label mb-0">{kind === "faq" ? "Questions" : kind === "features" ? "Cards" : "Quotes"}</span>
        <button
          type="button"
          onClick={() => onChange([...items, emptyItem()])}
          className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-brand-300 hover:text-brand-600"
        >
          <Plus className="h-3 w-3" /> Add {noun}
        </button>
      </div>

      {items.length === 0 && <p className="text-[11px] text-slate-400">No {noun}s yet.</p>}

      {items.map((item, index) => (
        <div key={index} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              {noun} {index + 1}
            </span>
            <IconButton label={`Remove ${noun}`} danger onClick={() => onChange(items.filter((_, position) => position !== index))}>
              <Trash2 className="h-3 w-3" />
            </IconButton>
          </div>

          {kind === "features" && (
            <>
              <div className="grid grid-cols-[70px_1fr] gap-2">
                <Input label="Icon" value={item.icon} onChange={(event) => patch(index, { icon: event.target.value })} placeholder="⚡" />
                <Input label="Title" value={item.title} onChange={(event) => patch(index, { title: event.target.value })} />
              </div>
              <TextArea
                label="Description"
                rows={2}
                value={item.description}
                onChange={(event) => patch(index, { description: event.target.value })}
              />
            </>
          )}

          {kind === "testimonials" && (
            <>
              <TextArea label="Quote" rows={2} value={item.quote} onChange={(event) => patch(index, { quote: event.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <Input label="Name" value={item.name} onChange={(event) => patch(index, { name: event.target.value })} />
                <Input label="Role" value={item.role} onChange={(event) => patch(index, { role: event.target.value })} />
              </div>
            </>
          )}

          {kind === "faq" && (
            <>
              <Input label="Question" value={item.question} onChange={(event) => patch(index, { question: event.target.value })} />
              <TextArea label="Answer" rows={2} value={item.answer} onChange={(event) => patch(index, { answer: event.target.value })} />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

function BlockFields({ block, onChange }: { block: PageBlock; onChange: (patch: Partial<PageBlock>) => void }) {
  switch (block.type) {
    case "hero":
      return (
        <div className="space-y-2.5">
          <Input label="Eyebrow" value={block.eyebrow} onChange={(event) => onChange({ eyebrow: event.target.value })} placeholder="Now available" />
          <TextArea label="Headline" rows={2} value={block.headline} onChange={(event) => onChange({ headline: event.target.value })} />
          <TextArea label="Subheading" rows={2} value={block.subheadline} onChange={(event) => onChange({ subheadline: event.target.value })} />
          <div>
            <span className="label">Alignment</span>
            <Segmented
              value={block.align}
              onChange={(value) => onChange({ align: value === "center" ? "center" : "left" })}
              options={[
                { value: "left", label: "Left" },
                { value: "center", label: "Centered" },
              ]}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input label="Primary button" value={block.primaryLabel} onChange={(event) => onChange({ primaryLabel: event.target.value })} />
            <UrlField label="Primary link" value={block.primaryUrl} onChange={(value) => onChange({ primaryUrl: value })} />
            <Input label="Secondary button" value={block.secondaryLabel} onChange={(event) => onChange({ secondaryLabel: event.target.value })} />
            <UrlField label="Secondary link" value={block.secondaryUrl} onChange={(value) => onChange({ secondaryUrl: value })} />
          </div>
          <ImageField
            label="Image"
            value={block.imageUrl}
            onChange={(value) => onChange({ imageUrl: value })}
            hint="Upload a product shot, or paste any image URL."
          />
          <Input label="Image alt text" value={block.imageAlt} onChange={(event) => onChange({ imageAlt: event.target.value })} />
          <Input label="Small note under buttons" value={block.note} onChange={(event) => onChange({ note: event.target.value })} />
        </div>
      );

    case "richtext":
      return (
        <TextArea
          label="Content"
          rows={8}
          mono
          value={block.content}
          onChange={(event) => onChange({ content: event.target.value })}
          hint="HTML allowed: headings, lists, links, images."
        />
      );

    case "features":
      return (
        <div className="space-y-2.5">
          <Input label="Heading" value={block.heading} onChange={(event) => onChange({ heading: event.target.value })} />
          <Input label="Intro line" value={block.intro} onChange={(event) => onChange({ intro: event.target.value })} />
          <ItemsEditor kind="features" items={block.items} onChange={(items) => onChange({ items })} />
        </div>
      );

    case "product":
      return (
        <div className="space-y-2.5">
          <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
            <Input label="Heading" value={block.heading} onChange={(event) => onChange({ heading: event.target.value })} />
            <Input label="Badge" value={block.badge} onChange={(event) => onChange({ badge: event.target.value })} placeholder="Best value" />
          </div>
          <TextArea label="Description" rows={2} value={block.intro} onChange={(event) => onChange({ intro: event.target.value })} />
          <div className="grid gap-2 sm:grid-cols-3">
            <Input label="Price" value={block.price} onChange={(event) => onChange({ price: event.target.value })} placeholder="$49" />
            <Input label="Compare-at price" value={block.compareAt} onChange={(event) => onChange({ compareAt: event.target.value })} placeholder="$79" />
            <Input label="Price note" value={block.priceNote} onChange={(event) => onChange({ priceNote: event.target.value })} />
          </div>
          <TextArea
            label="Bullets"
            rows={4}
            value={block.bullets.join("\n")}
            onChange={(event) => onChange({ bullets: event.target.value.split("\n").map((line) => line.replace(/\r$/, "")) })}
            hint="One bullet per line."
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <Input label="Button label" value={block.ctaLabel} onChange={(event) => onChange({ ctaLabel: event.target.value })} />
            <UrlField label="Checkout link" value={block.ctaUrl} onChange={(value) => onChange({ ctaUrl: value })} />
          </div>
          <ImageField
            label="Image"
            value={block.imageUrl}
            onChange={(value) => onChange({ imageUrl: value })}
            hint="Upload a product shot, or paste any image URL."
          />
          <Input label="Image alt text" value={block.imageAlt} onChange={(event) => onChange({ imageAlt: event.target.value })} />
        </div>
      );

    case "image":
      return (
        <div className="space-y-2.5">
          <ImageField
            label="Image"
            value={block.src}
            onChange={(value) => onChange({ src: value })}
            hint="Upload an image, or paste any image URL."
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <Input label="Alt text" value={block.alt} onChange={(event) => onChange({ alt: event.target.value })} />
            <Input label="Caption" value={block.caption} onChange={(event) => onChange({ caption: event.target.value })} />
          </div>
        </div>
      );

    case "testimonials":
      return (
        <div className="space-y-2.5">
          <Input label="Heading" value={block.heading} onChange={(event) => onChange({ heading: event.target.value })} />
          <ItemsEditor kind="testimonials" items={block.items} onChange={(items) => onChange({ items })} />
        </div>
      );

    case "faq":
      return (
        <div className="space-y-2.5">
          <Input label="Heading" value={block.heading} onChange={(event) => onChange({ heading: event.target.value })} />
          <ItemsEditor kind="faq" items={block.items} onChange={(items) => onChange({ items })} />
        </div>
      );

    case "cta":
      return (
        <div className="space-y-2.5">
          <Input label="Heading" value={block.heading} onChange={(event) => onChange({ heading: event.target.value })} />
          <TextArea label="Text" rows={2} value={block.content} onChange={(event) => onChange({ content: event.target.value })} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Input label="Button label" value={block.ctaLabel} onChange={(event) => onChange({ ctaLabel: event.target.value })} />
            <UrlField label="Button link" value={block.ctaUrl} onChange={(value) => onChange({ ctaUrl: value })} />
          </div>
        </div>
      );

    case "html":
      return (
        <TextArea
          label="HTML"
          rows={10}
          mono
          value={block.html}
          onChange={(event) => onChange({ html: event.target.value })}
          hint="Any HTML, iframe, embed or script. Inline GrooveSell order form embeds work here."
        />
      );

    default:
      return null;
  }
}

export default function PageEditor({ page }: { page: AdminPage }) {
  const router = useRouter();
  const [draft, setDraft] = useState<PageDraft>(() => toDraft(page));
  const [baseline, setBaseline] = useState(() => JSON.stringify(toDraft(page)));
  const [tab, setTab] = useState<Tab>("content");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const [previewBusy, setPreviewBusy] = useState(true);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const previewSeq = useRef(0);

  const dirty = JSON.stringify(draft) !== baseline;

  function update(patch: Partial<PageDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setMessage("");
  }

  function updateBlock(id: string, patch: Partial<PageBlock>) {
    setDraft((current) => ({
      ...current,
      blocks: current.blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)),
    }));
  }

  function addBlock(type: PageBlockType) {
    setDraft((current) => ({ ...current, blocks: [...current.blocks, newBlock(type)] }));
  }

  function moveBlock(id: string, direction: -1 | 1) {
    setDraft((current) => {
      const index = current.blocks.findIndex((block) => block.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.blocks.length) return current;
      const blocks = [...current.blocks];
      const [moved] = blocks.splice(index, 1);
      blocks.splice(target, 0, moved);
      return { ...current, blocks };
    });
  }

  function duplicateBlock(id: string) {
    setDraft((current) => {
      const index = current.blocks.findIndex((block) => block.id === id);
      if (index < 0) return current;
      const copy: PageBlock = { ...current.blocks[index], id: createBlockId() };
      const blocks = [...current.blocks];
      blocks.splice(index + 1, 0, copy);
      return { ...current, blocks };
    });
  }

  function removeBlock(id: string) {
    setDraft((current) => ({ ...current, blocks: current.blocks.filter((block) => block.id !== id) }));
  }

  const refreshPreview = useCallback(async (value: PageDraft) => {
    const sequence = previewSeq.current + 1;
    previewSeq.current = sequence;
    setPreviewBusy(true);
    try {
      const response = await fetch("/api/admin/pages/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      if (!response.ok) return;
      const html = await response.text();
      if (previewSeq.current === sequence) setPreview(html);
    } catch {
      // A preview failure never blocks editing.
    } finally {
      if (previewSeq.current === sequence) setPreviewBusy(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshPreview(draft);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [draft, refreshPreview]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/pages/${page.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = (await response.json().catch(() => ({}))) as { page?: AdminPage; error?: string };
      if (!response.ok || !data.page) {
        setError(data.error ?? "Could not save the page.");
        return;
      }
      const next = toDraft(data.page);
      setDraft(next);
      setBaseline(JSON.stringify(next));
      setMessage("Saved");
      router.refresh();
    } catch {
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/pages/${page.id}`, { method: "DELETE" });
      if (!response.ok) {
        setError("Could not delete the page.");
        return;
      }
      router.push("/admin/pages");
      router.refresh();
    } catch {
      setError("Network error while deleting the page.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/admin/pages" className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-3 w-3" /> All pages
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-semibold tracking-tight text-slate-900">{draft.title || "Untitled page"}</h1>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                draft.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
              }`}
            >
              {draft.status === "published" ? "Published" : "Draft"}
            </span>
            {dirty && <span className="text-[11px] font-medium text-amber-600">Unsaved changes</span>}
            {message && (
              <span className="text-[11px] font-medium text-emerald-600" role="status">
                {message}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/${draft.slug}`} target="_blank" rel="noreferrer" className="btn-secondary">
            <ExternalLink className="h-4 w-4" /> View
          </Link>
          <button type="button" onClick={save} disabled={saving || !dirty} className="btn-primary">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="flex items-end gap-1">
          <span className="pb-2.5 font-mono text-[12px] text-slate-400">trytools.cloud/</span>
          <div className="w-56">
            <Input
              label="URL slug"
              value={draft.slug}
              onChange={(event) => update({ slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
            />
          </div>
        </div>
        <div className="w-40">
          <Select
            label="Status"
            value={draft.status}
            onChange={(event) => update({ status: event.target.value === "published" ? "published" : "draft" })}
            options={[
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published" },
            ]}
          />
        </div>
      </div>

      {error && <div className="mt-3"><ErrorNote message={error} /></div>}

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
        <div className="min-w-0 space-y-4">
          <Segmented
            value={tab}
            onChange={(value) => setTab(value as Tab)}
            options={[
              { value: "content", label: "Content" },
              { value: "design", label: "Design & SEO" },
              { value: "code", label: "GrooveSell code" },
            ]}
          />

          {tab === "content" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Segmented
                  value={draft.mode}
                  onChange={(value) => update({ mode: value === "html" ? "html" : "builder" })}
                  options={[
                    { value: "builder", label: "Builder blocks" },
                    { value: "html", label: "Raw HTML" },
                  ]}
                />
                <p className="text-[11px] text-slate-400">
                  {draft.mode === "builder" ? "Compose the page from blocks." : "Paste a complete page or a fragment."}
                </p>
              </div>

              {draft.mode === "html" ? (
                <div className="space-y-2">
                  <TextArea
                    label="Page HTML"
                    rows={22}
                    mono
                    value={draft.html}
                    onChange={(event) => update({ html: event.target.value })}
                    hint="Paste a full HTML document or just a body fragment. CSS and JS are kept exactly as written."
                  />
                  <p className="text-[11px] leading-5 text-slate-400">
                    If you paste a complete document (starts with &lt;!DOCTYPE html&gt; or contains &lt;html&gt;), it is
                    served as-is and your GrooveSell head code is inserted before &lt;/head&gt; and body code before
                    &lt;/body&gt;.
                  </p>
                </div>
              ) : (
                <>
                  {draft.blocks.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-5 py-10 text-center">
                      <p className="text-sm font-medium text-slate-800">This page has no blocks yet</p>
                      <p className="mt-1 text-[12px] text-slate-500">Add a hero to start, or switch to Raw HTML.</p>
                    </div>
                  )}

                  {draft.blocks.map((block, index) => (
                    <div key={block.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-slate-200">
                            {PAGE_BLOCK_LABELS[block.type]}
                          </span>
                          <span className="truncate text-[11px] text-slate-400">{blockSummary(block)}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <IconButton label="Move up" onClick={() => moveBlock(block.id, -1)} disabled={index === 0}>
                            <ArrowUp className="h-3 w-3" />
                          </IconButton>
                          <IconButton
                            label="Move down"
                            onClick={() => moveBlock(block.id, 1)}
                            disabled={index === draft.blocks.length - 1}
                          >
                            <ArrowDown className="h-3 w-3" />
                          </IconButton>
                          <IconButton label="Duplicate block" onClick={() => duplicateBlock(block.id)}>
                            <Copy className="h-3 w-3" />
                          </IconButton>
                          <IconButton label="Remove block" danger onClick={() => removeBlock(block.id)}>
                            <Trash2 className="h-3 w-3" />
                          </IconButton>
                        </div>
                      </div>
                      <div className="p-3">
                        <BlockFields block={block} onChange={(patch) => updateBlock(block.id, patch)} />
                      </div>
                    </div>
                  ))}

                  <div className="rounded-2xl border border-slate-200 bg-white p-3">
                    <p className="label">Add a block</p>
                    <div className="mt-1 grid gap-2 sm:grid-cols-2">
                      {PAGE_BLOCK_TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => addBlock(type)}
                          className="flex items-start gap-2 rounded-xl border border-slate-200 px-3 py-2 text-left transition hover:border-brand-300 hover:bg-brand-50/40"
                        >
                          <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="min-w-0">
                            <span className="block text-[12px] font-semibold text-slate-800">{PAGE_BLOCK_LABELS[type]}</span>
                            <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">{PAGE_BLOCK_DESCRIPTIONS[type]}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === "design" && (
            <div className="space-y-4">
              <div className="card space-y-3 p-4">
                <h2 className="text-sm font-semibold text-slate-900">Page</h2>
                <Input label="Page name (internal)" value={draft.title} onChange={(event) => update({ title: event.target.value })} />
                <Input
                  label="Browser / search title"
                  value={draft.metaTitle}
                  onChange={(event) => update({ metaTitle: event.target.value })}
                  placeholder="Defaults to the page name"
                />
                <ImageField
                  label="Social share image"
                  value={draft.ogImage}
                  onChange={(value) => update({ ogImage: value })}
                  hint="Shown in link previews. 1200 × 630px works best; leave blank to use the site image."
                />
                <TextArea
                  label="Meta description"
                  rows={3}
                  value={draft.metaDescription}
                  onChange={(event) => update({ metaDescription: event.target.value })}
                  hint="Shown in search results and link previews. Around 160 characters works best."
                />
                <Toggle label="Ask search engines not to index this page" checked={draft.noindex} onChange={(value) => update({ noindex: value })} />
              </div>

              <div className="card space-y-3 p-4">
                <h2 className="text-sm font-semibold text-slate-900">Style</h2>
                <p className="text-[11px] text-slate-500">
                  Applies to builder pages. Raw HTML pages use their own CSS.
                </p>
                <div>
                  <span className="label">Theme</span>
                  <Segmented
                    value={draft.theme}
                    onChange={(value) => update({ theme: value as PageTheme })}
                    options={[
                      { value: "light", label: "Light" },
                      { value: "dark", label: "Dark" },
                    ]}
                  />
                </div>
                <div>
                  <span className="label">Accent colour</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Accent colour"
                      value={draft.accent}
                      onChange={(event) => update({ accent: event.target.value })}
                      className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                    />
                    <div className="w-32">
                      <Input
                        value={draft.accent}
                        onChange={(event) => update({ accent: event.target.value })}
                        className="font-mono text-[12px]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "code" && (
            <div className="space-y-4">
              <div className="card space-y-3 p-4">
                <h2 className="text-sm font-semibold text-slate-900">GrooveSell conversion code</h2>
                <p className="text-[11.5px] leading-5 text-slate-500">
                  Paste the snippets GrooveSell gives you for this product. The head code is added inside{" "}
                  <span className="font-mono">&lt;head&gt;</span>, the body code just before{" "}
                  <span className="font-mono">&lt;/body&gt;</span> — exactly as pasted, with no rewriting — so sale
                  tracking and order-form embeds work.
                </p>
                <TextArea
                  label="Header code (head)"
                  rows={8}
                  mono
                  value={draft.headCode}
                  onChange={(event) => update({ headCode: event.target.value })}
                  placeholder="<script>…</script>"
                />
                <TextArea
                  label="Body code"
                  rows={8}
                  mono
                  value={draft.bodyCode}
                  onChange={(event) => update({ bodyCode: event.target.value })}
                  placeholder="<script>…</script> or an order-form snippet"
                />
                <p className="text-[11px] leading-5 text-slate-400">
                  If the snippet contains <span className="font-mono">{"</script>"}</span> inside a string, keep it escaped
                  as GrooveSell supplies it.
                </p>
              </div>

              <div className="card space-y-2 p-4">
                <h2 className="text-sm font-semibold text-slate-900">Danger zone</h2>
                <p className="text-[11.5px] leading-5 text-slate-500">
                  Deleting removes the page and its URL permanently. Unpublishing keeps it but takes it offline.
                </p>
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={remove} disabled={deleting} className="rounded-lg bg-rose-600 px-3 py-1.5 text-[12px] font-semibold text-white">
                      {deleting ? "Deleting…" : "Delete this page"}
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(false)} className="text-[12px] text-slate-500 hover:text-slate-800">
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-[12px] font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete page
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="xl:sticky xl:top-24 xl:h-fit">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2">
              <p className="truncate font-mono text-[11px] text-slate-500">trytools.cloud/{draft.slug}</p>
              <div className="flex items-center gap-1">
                {previewBusy && <Loader2 className="mr-1 h-3 w-3 animate-spin text-slate-400" />}
                <IconButton label="Desktop preview" onClick={() => setDevice("desktop")}>
                  <Monitor className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton label="Mobile preview" onClick={() => setDevice("mobile")}>
                  <Smartphone className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton label="Refresh preview" onClick={() => void refreshPreview(draft)}>
                  <RefreshCw className="h-3.5 w-3.5" />
                </IconButton>
              </div>
            </div>
            <div className={`bg-slate-100 p-2 ${device === "mobile" ? "flex justify-center" : ""}`}>
              <iframe
                title="Page preview"
                srcDoc={preview}
                sandbox="allow-scripts allow-forms allow-popups allow-modals"
                className={`h-[68vh] rounded-xl border border-slate-200 bg-white ${device === "mobile" ? "w-[390px]" : "w-full"}`}
              />
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            Preview of the unsaved page. Published pages are live at the URL above.
          </p>
        </div>
      </div>
    </div>
  );
}
