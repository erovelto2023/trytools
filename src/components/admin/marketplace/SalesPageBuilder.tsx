"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, GripVertical, Loader2, Monitor, Plus, Save, Smartphone, Trash2 } from "lucide-react";
import ImageField from "@/components/admin/ImageField";
import SalesSections, { type SalesProductInfo } from "@/components/marketplace/SalesSections";
import { postJson } from "@/lib/marketplace/client";
import {
  SALES_SECTION_TYPES,
  SECTION_BACKGROUNDS,
  createSalesSection,
  defaultSalesSections,
  productTypeLabel,
  type SalesSection,
  type SalesSectionType,
} from "@/lib/marketplace/core";
import type { SalesTemplateView } from "@/lib/marketplace/types";

export type BuilderProduct = {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  description: string;
  mainImage: string;
  gallery: string[];
  productType: string;
  externalUrl: string;
  externalDeliveryUrl: string;
  priceCents: number;
  salePriceCents: number | null;
  finalPriceCents: number;
  currency: string;
  free: boolean;
  salesMode: "internal" | "external";
  vendor: string;
};

const ITEM_TYPES: SalesSectionType[] = ["benefits", "included", "previews", "features", "audience", "testimonials", "faq", "pricing"];
const IMAGE_TYPES: SalesSectionType[] = ["hero", "intro", "included", "features", "audience", "guarantee", "cta", "pricing"];
const VIDEO_TYPES: SalesSectionType[] = ["intro", "benefits", "included", "features", "audience"];
const CTA_TYPES: SalesSectionType[] = ["hero", "intro", "pricing", "cta", "features", "included"];
const EYEBROW_TYPES: SalesSectionType[] = ["hero", "cta", "intro"];
const SUBHEADING_TYPES: SalesSectionType[] = ["hero", "intro", "features", "pricing", "cta", "guarantee"];

function newId(): string {
  return `s${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-3)}`;
}

export default function SalesPageBuilder({
  sections,
  onChange,
  product,
  templates,
  onTemplatesChange,
}: {
  sections: SalesSection[];
  onChange: (next: SalesSection[]) => void;
  product: BuilderProduct;
  templates: SalesTemplateView[];
  onTemplatesChange: (next: SalesTemplateView[]) => void;
}) {
  const [addType, setAddType] = useState<SalesSectionType>("intro");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [showPreview, setShowPreview] = useState(false);
  const [templateId, setTemplateId] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const previewProduct: SalesProductInfo = {
    id: product.id || "preview",
    slug: product.slug || "preview",
    title: product.title || "Your product title",
    priceCents: product.priceCents,
    salePriceCents: product.salePriceCents,
    finalPriceCents: product.finalPriceCents,
    currency: product.currency,
    free: product.free,
    salesMode: product.salesMode,
    externalUrl: product.externalUrl,
    externalDeliveryUrl: product.externalDeliveryUrl,
    typeLabel: productTypeLabel(product.productType),
    vendor: product.vendor || "TryTools",
    image: product.mainImage,
    shortDescription: product.shortDescription,
  };

  function patch(index: number, changes: Partial<SalesSection>) {
    onChange(sections.map((section, i) => (i === index ? { ...section, ...changes } : section)));
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= sections.length || from === to) return;
    const next = [...sections];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  function addSection() {
    onChange([...sections, createSalesSection(addType)]);
    setNotice(`Added section: ${SALES_SECTION_TYPES.find((entry) => entry.id === addType)?.label}.`);
  }

  function loadDefaultLayout() {
    if (sections.length && !window.confirm("Replace the current sections with the default layout?")) return;
    const base = defaultSalesSections({
      title: product.title || "Your product",
      shortDescription: product.shortDescription,
      description: product.description,
      image: product.mainImage,
      gallery: product.gallery,
      typeLabel: productTypeLabel(product.productType),
      externalUrl: product.externalUrl,
    });
    onChange(base.map((section) => ({ ...section, id: newId() })));
    setNotice("Loaded the default layout built from your product details. Edit it and save the product.");
  }

  function loadTemplate() {
    const template = templates.find((entry) => entry.id === templateId);
    if (!template) {
      setError("Choose a saved template first.");
      return;
    }
    if (sections.length && !window.confirm(`Replace the current sections with the "${template.name}" template?`)) return;
    setError("");
    onChange(template.sections.map((section) => ({ ...section, id: newId() })));
    setNotice(`Template "${template.name}" loaded. Save the product to keep it.`);
  }

  async function saveTemplate() {
    setError("");
    setNotice("");
    if (templateName.trim().length < 2) {
      setError("Enter a template name (at least 2 characters).");
      return;
    }
    if (!sections.length) {
      setError("Add at least one section before saving a template.");
      return;
    }
    setBusy("template-save");
    const res = await postJson<{ template?: SalesTemplateView }>("/api/admin/marketplace/templates", { name: templateName, sections });
    setBusy("");
    if (!res.ok || !res.data.template) {
      setError(res.data.error || "Could not save the template.");
      return;
    }
    onTemplatesChange([res.data.template, ...templates]);
    setTemplateName("");
    setTemplateId(res.data.template.id);
    setNotice(`Template "${res.data.template.name}" saved for reuse.`);
  }

  async function deleteTemplate() {
    const template = templates.find((entry) => entry.id === templateId);
    if (!template) {
      setError("Choose a template to delete.");
      return;
    }
    if (!window.confirm(`Delete the template "${template.name}"?`)) return;
    setBusy("template-delete");
    const res = await postJson(`/api/admin/marketplace/templates/${template.id}`, {}, "DELETE");
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not delete the template.");
      return;
    }
    onTemplatesChange(templates.filter((entry) => entry.id !== template.id));
    setTemplateId("");
    setNotice("Template deleted.");
  }

  function updateItem(index: number, itemIndex: number, changes: Partial<{ title: string; text: string }>) {
    const section = sections[index];
    patch(index, { items: section.items.map((item, i) => (i === itemIndex ? { ...item, ...changes } : item)) });
  }

  return (
    <div className="space-y-4">
      <div className="mkt-card space-y-3 p-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1">
            <label htmlFor="builder-add-type" className="label">Add a section</label>
            <select id="builder-add-type" value={addType} onChange={(event) => setAddType(event.target.value as SalesSectionType)} className="field !py-2 text-[13px]">
              {SALES_SECTION_TYPES.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.label}</option>
              ))}
            </select>
          </div>
          <button type="button" onClick={addSection} className="btn-primary !px-4 !py-2 text-[12.5px]">
            <Plus className="h-3.5 w-3.5" /> Add section
          </button>
          <button type="button" onClick={loadDefaultLayout} className="btn-secondary !px-4 !py-2 text-[12.5px]">
            Load default layout
          </button>
          <button type="button" onClick={() => setShowPreview((open) => !open)} className="btn-secondary !px-4 !py-2 text-[12.5px]" aria-pressed={showPreview}>
            <Eye className="h-3.5 w-3.5" /> {showPreview ? "Hide preview" : "Show preview"}
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-2 border-t border-slate-200/60 pt-3">
          <div className="min-w-44 flex-1">
            <label htmlFor="builder-template" className="label">Reusable templates</label>
            <select id="builder-template" value={templateId} onChange={(event) => setTemplateId(event.target.value)} className="field !py-2 text-[13px]">
              <option value="">{templates.length ? "Choose a template…" : "No templates saved yet"}</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>{template.name} ({template.sections.length} sections)</option>
              ))}
            </select>
          </div>
          <button type="button" onClick={loadTemplate} disabled={!templateId} className="btn-secondary !px-4 !py-2 text-[12.5px]">Load template</button>
          <button type="button" onClick={() => void deleteTemplate()} disabled={!templateId || busy !== ""} className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-[12.5px] font-medium text-rose-500 hover:bg-rose-400/10 disabled:opacity-40">
            {busy === "template-delete" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Delete
          </button>
          <div className="min-w-44 flex-1">
            <label htmlFor="builder-template-name" className="label">Save current sections as template</label>
            <input id="builder-template-name" value={templateName} onChange={(event) => setTemplateName(event.target.value)} maxLength={120} placeholder="Template name" className="field !py-2 text-[13px]" />
          </div>
          <button type="button" onClick={() => void saveTemplate()} disabled={busy !== ""} className="btn-secondary !px-4 !py-2 text-[12.5px]">
            {busy === "template-save" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save template
          </button>
        </div>

        {error && <p role="alert" className="text-[12px] text-rose-500">{error}</p>}
        {notice && <p role="status" className="text-[12px] text-emerald-500">{notice}</p>}
      </div>

      {showPreview && (
        <div className="mkt-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 px-4 py-2.5">
            <p className="text-[12px] font-semibold text-slate-700">Live preview {product.title ? `— ${product.title}` : "(using placeholder title)"}</p>
            <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
              <button type="button" onClick={() => setDevice("desktop")} aria-pressed={device === "desktop"} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12px] font-medium ${device === "desktop" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"}`}>
                <Monitor className="h-3.5 w-3.5" /> Desktop
              </button>
              <button type="button" onClick={() => setDevice("mobile")} aria-pressed={device === "mobile"} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12px] font-medium ${device === "mobile" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"}`}>
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </button>
            </div>
          </div>
          <div className="bg-[#050816] p-3">
            <div className={device === "mobile" ? "mx-auto w-[390px] max-w-full overflow-hidden rounded-2xl border border-slate-200/30" : "overflow-hidden rounded-2xl border border-slate-200/30"}>
              {sections.length ? (
                <SalesSections sections={sections} product={previewProduct} preview compact={device === "mobile"} />
              ) : (
                <p className="p-8 text-center text-sm text-slate-400">No sections yet. Add a section or load the default layout to see the preview.</p>
              )}
            </div>
          </div>
          <p className="border-t border-slate-200/60 px-4 py-2 text-[11px] text-slate-500">The preview is a safe render of your sections. Buttons are inactive in preview mode. Rich text is sanitised before display.</p>
        </div>
      )}

      {sections.length === 0 ? (
        <div className="mkt-card p-8 text-center">
          <h3 className="mkt-heading text-base font-semibold text-slate-900">No custom sections yet</h3>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-slate-500">Until you add sections, the public sales page uses an automatic layout built from the product details. Add sections to take full control, or start from the default layout.</p>
        </div>
      ) : (
        <ol className="space-y-3">
          {sections.map((section, index) => {
            const type = section.type;
            return (
              <li
                key={section.id}
                draggable
                onDragStart={(event) => {
                  if ((event.target as HTMLElement).closest("input, textarea, select, button")) {
                    event.preventDefault();
                    return;
                  }
                  setDragIndex(index);
                  event.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(event) => {
                  if (dragIndex !== null) event.preventDefault();
                }}
                onDrop={(event) => {
                  if (dragIndex === null) return;
                  event.preventDefault();
                  move(dragIndex, index);
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`mkt-card p-4 ${dragIndex === index ? "opacity-60" : ""}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 cursor-grab place-items-center rounded-lg bg-slate-100 text-slate-500" title="Drag to reorder">
                      <GripVertical className="h-4 w-4" />
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">#{index + 1}</span>
                    <span className="mkt-chip">{SALES_SECTION_TYPES.find((entry) => entry.id === type)?.label || type}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => move(index, index - 1)} disabled={index === 0} aria-label="Move section up" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40">
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => move(index, index + 1)} disabled={index === sections.length - 1} aria-label="Move section down" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => onChange([...sections.slice(0, index + 1), { ...section, id: newId(), items: section.items.map((item) => ({ ...item })) }, ...sections.slice(index + 1)])} aria-label="Duplicate section" title="Duplicate section" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => onChange(sections.filter((_, i) => i !== index))} aria-label="Remove section" title="Remove section" className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-400/10">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className={type === "previews" || type === "faq" || type === "testimonials" ? "sm:col-span-2" : ""}>
                    <label htmlFor={`sec-${section.id}-heading`} className="label">Heading</label>
                    <input id={`sec-${section.id}-heading`} value={section.heading} onChange={(event) => patch(index, { heading: event.target.value })} maxLength={240} className="field !py-2 text-[13px]" />
                  </div>
                  {EYEBROW_TYPES.includes(type) && (
                    <div>
                      <label htmlFor={`sec-${section.id}-eyebrow`} className="label">Eyebrow (small label above the heading)</label>
                      <input id={`sec-${section.id}-eyebrow`} value={section.eyebrow} onChange={(event) => patch(index, { eyebrow: event.target.value })} maxLength={120} className="field !py-2 text-[13px]" />
                    </div>
                  )}
                  {SUBHEADING_TYPES.includes(type) && (
                    <div className="sm:col-span-2">
                      <label htmlFor={`sec-${section.id}-sub`} className="label">Subheading</label>
                      <input id={`sec-${section.id}-sub`} value={section.subheading} onChange={(event) => patch(index, { subheading: event.target.value })} maxLength={600} className="field !py-2 text-[13px]" />
                    </div>
                  )}
                  <div>
                    <label htmlFor={`sec-${section.id}-bg`} className="label">Background</label>
                    <select id={`sec-${section.id}-bg`} value={section.background} onChange={(event) => patch(index, { background: event.target.value as SalesSection["background"] })} className="field !py-2 text-[13px]">
                      {SECTION_BACKGROUNDS.map((entry) => (
                        <option key={entry.id} value={entry.id}>{entry.label}</option>
                      ))}
                    </select>
                  </div>
                  {CTA_TYPES.includes(type) && (
                    <>
                      <div>
                        <label htmlFor={`sec-${section.id}-ctalabel`} className="label">Button label</label>
                        <input id={`sec-${section.id}-ctalabel`} value={section.ctaLabel} onChange={(event) => patch(index, { ctaLabel: event.target.value })} maxLength={60} placeholder="Buy now" className="field !py-2 text-[13px]" />
                      </div>
                      <div>
                        <label htmlFor={`sec-${section.id}-ctaurl`} className="label">Button link (leave empty to scroll to the purchase box)</label>
                        <input id={`sec-${section.id}-ctaurl`} value={section.ctaUrl} onChange={(event) => patch(index, { ctaUrl: event.target.value })} maxLength={600} placeholder="https://… or /marketplace/…" className="field !py-2 text-[13px]" />
                      </div>
                    </>
                  )}
                  <div className="sm:col-span-2">
                    <label htmlFor={`sec-${section.id}-body`} className="label">Text / rich text</label>
                    <textarea id={`sec-${section.id}-body`} value={section.body} onChange={(event) => patch(index, { body: event.target.value })} rows={3} placeholder="Paragraphs of text. Simple HTML such as <strong>, <em>, <ul><li>, <a href> and <h3> is allowed; scripts are removed." className="field text-[13px]" />
                  </div>
                  {IMAGE_TYPES.includes(type) && (
                    <div className="sm:col-span-2">
                      <ImageField label="Section image" value={section.image} onChange={(value) => patch(index, { image: value })} hint="Shown beside or above this section. Leave empty to use the product main image." />
                    </div>
                  )}
                  {VIDEO_TYPES.includes(type) && (
                    <div className="sm:col-span-2">
                      <label htmlFor={`sec-${section.id}-video`} className="label">Video embed URL (optional)</label>
                      <input id={`sec-${section.id}-video`} value={section.videoUrl} onChange={(event) => patch(index, { videoUrl: event.target.value })} maxLength={600} placeholder="https://www.youtube.com/embed/…" className="field !py-2 text-[13px]" />
                    </div>
                  )}
                </div>

                {ITEM_TYPES.includes(type) && (
                  <div className="mt-3 border-t border-slate-200/60 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="label !mb-0">
                        {type === "faq" ? "Questions and answers" : type === "testimonials" ? "Testimonials" : type === "pricing" ? "Included in the price" : type === "previews" ? "Preview images" : type === "benefits" ? "Benefits" : type === "audience" ? "Audience groups" : type === "features" ? "Features / specifications" : "Included items"}
                      </span>
                      <button
                        type="button"
                        onClick={() => patch(index, { items: [...section.items, type === "previews" ? { title: "", text: "" } : { title: "", text: "" }] })}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Plus className="h-3 w-3" /> Add item
                      </button>
                    </div>
                    {section.items.length === 0 ? (
                      <p className="mt-2 text-[12px] text-slate-500">No items yet.</p>
                    ) : (
                      <ul className="mt-2 space-y-2">
                        {section.items.map((item, itemIndex) => (
                          <li key={itemIndex} className="rounded-xl border border-slate-200/70 bg-slate-50/60 p-2.5">
                            <div className="flex items-start gap-2">
                              <div className="min-w-0 flex-1 space-y-2">
                                <input
                                  value={item.title}
                                  onChange={(event) => updateItem(index, itemIndex, { title: event.target.value })}
                                  maxLength={240}
                                  placeholder={type === "faq" ? "Question" : type === "testimonials" ? "Customer name" : type === "previews" ? "Caption (optional)" : "Title"}
                                  aria-label={`Item ${itemIndex + 1} title`}
                                  className="field !py-1.5 text-[12.5px]"
                                />
                                {type === "previews" ? (
                                  <ImageField label="Preview image" value={item.text} onChange={(value) => updateItem(index, itemIndex, { text: value })} />
                                ) : (
                                  <textarea
                                    value={item.text}
                                    onChange={(event) => updateItem(index, itemIndex, { text: event.target.value })}
                                    rows={2}
                                    placeholder={type === "faq" ? "Answer" : type === "testimonials" ? "Quote from a real customer" : "Short description"}
                                    aria-label={`Item ${itemIndex + 1} text`}
                                    className="field !py-1.5 text-[12.5px]"
                                  />
                                )}
                              </div>
                              <button type="button" onClick={() => patch(index, { items: section.items.filter((_, i) => i !== itemIndex) })} aria-label={`Remove item ${itemIndex + 1}`} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-400/10">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
