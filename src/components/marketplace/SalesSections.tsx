import { Check, CheckCircle2, ShieldCheck } from "lucide-react";
import { discountPercent, formatMoney, sanitizeHtml, type SalesSection } from "@/lib/marketplace/core";
import { sectionBackgroundClass } from "@/lib/marketplace/types";
import type { ActionProduct } from "./ProductActions";

export type SalesProductInfo = ActionProduct & {
  vendor: string;
  image: string;
  shortDescription: string;
};

function CtaButton({ label, preview, fallback = "Get it now" }: { label: string; preview: boolean; fallback?: string }) {
  const text = label.trim() || fallback;
  if (preview) {
    return <span className="tt-grad-btn inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-semibold">{text}</span>;
  }
  return (
    <a href="#purchase" className="tt-grad-btn inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-semibold">
      {text}
    </a>
  );
}

/**
 * Renders the admin-built sales page sections. All rich text is passed through
 * sanitizeHtml before it reaches the DOM, on the server and in the admin preview.
 */
export default function SalesSections({
  sections,
  product,
  preview = false,
  compact = false,
}: {
  sections: SalesSection[];
  product: SalesProductInfo;
  preview?: boolean;
  compact?: boolean;
}) {
  const percent = discountPercent(product.priceCents, product.salePriceCents);
  return (
    <div className={preview ? "pointer-events-none select-none" : ""}>
      {sections.map((section) => {
        const soft = section.background === "soft";
        const padding = compact ? "px-4 py-8 sm:px-6 sm:py-10" : "px-5 py-12 sm:px-8 sm:py-16";
        const bg = `${sectionBackgroundClass(section.background)} ${soft ? "mkt-section-soft" : ""}`;
        const html = sanitizeHtml(section.body || "");

        if (section.type === "hero") {
          const image = section.image || product.image;
          return (
            <section key={section.id} className={`${bg || "mkt-hero"} relative overflow-hidden ${padding}`}>
              <div className={`mx-auto grid max-w-6xl items-center gap-8 ${image ? "md:grid-cols-2" : ""}`}>
                <div>
                  {section.eyebrow && <p className="mkt-chip mb-3">{section.eyebrow}</p>}
                  <h1 className={`mkt-heading font-bold text-slate-900 ${compact ? "text-2xl sm:text-3xl" : "text-3xl leading-tight sm:text-5xl"}`}>{section.heading || product.title}</h1>
                  {(section.subheading || product.shortDescription) && (
                    <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">{section.subheading || product.shortDescription}</p>
                  )}
                  {section.body && <div className="mkt-article mt-4" dangerouslySetInnerHTML={{ __html: html }} />}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <CtaButton label={section.ctaLabel} preview={preview} />
                    <div className="flex items-baseline gap-2">
                      <span className="mkt-heading text-2xl font-bold text-slate-900">{product.free ? "Free" : formatMoney(product.finalPriceCents, product.currency)}</span>
                      {percent > 0 && <span className="text-sm text-slate-400 line-through">{formatMoney(product.priceCents, product.currency)}</span>}
                    </div>
                  </div>
                  {section.ctaUrl && !preview && (
                    <a href={section.ctaUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-[12px] text-slate-500 underline">
                      More details
                    </a>
                  )}
                </div>
                {image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt={section.heading || product.title} className="w-full rounded-2xl border border-slate-200/60 object-cover shadow-2xl shadow-slate-900/30" />
                )}
              </div>
            </section>
          );
        }

        if (section.type === "previews") {
          const images = section.items.map((item) => ({ src: item.text, title: item.title })).filter((item) => /^(\/|https?:\/\/)/i.test(item.src));
          const gallery = images.length ? images : (product.image ? [{ src: product.image, title: product.title }] : []);
          return (
            <section key={section.id} className={`${bg || ""} ${padding}`}>
              <div className="mx-auto max-w-6xl">
                {section.heading && <h2 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">{section.heading}</h2>}
                {html && <div className="mkt-article mt-4" dangerouslySetInnerHTML={{ __html: html }} />}
                <div className={`mt-6 grid gap-4 ${compact ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`}>
                  {gallery.map((item, index) => (
                    <figure key={`${section.id}-${index}`} className="mkt-card overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.src} alt={item.title || `Preview ${index + 1}`} className="aspect-[16/10] w-full object-cover" loading="lazy" />
                      {item.title && <figcaption className="px-3 py-2 text-[12px] text-slate-500">{item.title}</figcaption>}
                    </figure>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (section.type === "pricing") {
          return (
            <section key={section.id} className={`${bg || ""} ${padding}`}>
              <div className="mx-auto max-w-3xl text-center">
                <h2 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">{section.heading || "Simple pricing"}</h2>
                {section.subheading && <p className="mt-3 text-slate-600">{section.subheading}</p>}
                {html && <div className="mkt-article mt-4" dangerouslySetInnerHTML={{ __html: html }} />}
                <div className="mkt-card mx-auto mt-6 max-w-md p-6">
                  <div className="flex items-baseline justify-center gap-2">
                    <span className="mkt-heading text-4xl font-bold text-slate-900">{product.free ? "Free" : formatMoney(product.finalPriceCents, product.currency)}</span>
                    {percent > 0 && <span className="text-base text-slate-400 line-through">{formatMoney(product.priceCents, product.currency)}</span>}
                  </div>
                  {percent > 0 && <p className="mt-1 text-[12px] font-semibold text-emerald-500">Save {percent}% today</p>}
                  {section.items.length > 0 && (
                    <ul className="mt-5 space-y-2 text-left text-sm text-slate-600">
                      {section.items.map((item, index) => (
                        <li key={index} className="flex gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                          <span>
                            {item.title && <strong className="font-semibold text-slate-800">{item.title}</strong>}
                            {item.title && item.text ? " — " : ""}
                            {item.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-6 flex justify-center">
                    <CtaButton label={section.ctaLabel} preview={preview} fallback={product.free ? "Get it free" : "Buy now"} />
                  </div>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === "faq") {
          return (
            <section key={section.id} className={`${bg || ""} ${padding}`}>
              <div className="mx-auto max-w-3xl">
                <h2 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">{section.heading || "Questions and answers"}</h2>
                {html && <div className="mkt-article mt-4" dangerouslySetInnerHTML={{ __html: html }} />}
                <div className="mt-6 space-y-2.5">
                  {section.items.map((item, index) => (
                    <details key={index} className="mkt-card group p-4" open={index === 0 && compact}>
                      <summary className="mkt-heading cursor-pointer list-none text-[15px] font-semibold text-slate-900 marker:hidden">
                        {item.title || "Question"}
                      </summary>
                      <div className="mkt-article mt-2 text-[14px]" dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.text) }} />
                    </details>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (section.type === "testimonials") {
          return (
            <section key={section.id} className={`${bg || ""} ${padding}`}>
              <div className="mx-auto max-w-5xl">
                <h2 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">{section.heading || "What customers say"}</h2>
                {html && <div className="mkt-article mt-4" dangerouslySetInnerHTML={{ __html: html }} />}
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {section.items.map((item, index) => (
                    <figure key={index} className="mkt-card p-5">
                      <p className="text-amber-400" aria-hidden="true">★★★★★</p>
                      <blockquote className="mt-2 text-[14px] leading-6 text-slate-700">“{item.text}”</blockquote>
                      <figcaption className="mt-3 text-[12px] font-semibold text-slate-500">{item.title}</figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (section.type === "guarantee") {
          return (
            <section key={section.id} className={`${bg || ""} ${padding}`}>
              <div className="mkt-card mx-auto flex max-w-3xl flex-col items-start gap-4 p-6 sm:flex-row">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-500">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="mkt-heading text-xl font-bold text-slate-900">{section.heading || "Our guarantee"}</h2>
                  {html && <div className="mkt-article mt-2" dangerouslySetInnerHTML={{ __html: html }} />}
                </div>
              </div>
            </section>
          );
        }

        if (section.type === "cta") {
          return (
            <section key={section.id} className={`${bg || "mkt-hero"} ${padding}`}>
              <div className="mx-auto max-w-3xl text-center">
                {section.eyebrow && <p className="mkt-chip mb-3">{section.eyebrow}</p>}
                <h2 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-4xl">{section.heading || "Ready to get started?"}</h2>
                {section.subheading && <p className="mt-3 text-slate-600">{section.subheading}</p>}
                {html && <div className="mkt-article mt-4" dangerouslySetInnerHTML={{ __html: html }} />}
                {section.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={section.image} alt="" className="mx-auto mt-5 max-h-64 rounded-2xl object-cover" />
                )}
                <div className="mt-6 flex justify-center">
                  <CtaButton label={section.ctaLabel} preview={preview} />
                </div>
              </div>
            </section>
          );
        }

        /* intro, benefits, included, features, audience */
        return (
          <section key={section.id} className={`${bg || ""} ${padding}`}>
            <div className="mx-auto max-w-5xl">
              {section.eyebrow && <p className="mkt-chip mb-3">{section.eyebrow}</p>}
              {section.heading && <h2 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">{section.heading}</h2>}
              {section.subheading && <p className="mt-3 max-w-3xl text-slate-600">{section.subheading}</p>}
              {section.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={section.image} alt="" className="mt-5 w-full rounded-2xl border border-slate-200/60 object-cover" />
              )}
              {section.videoUrl && /^https?:\/\//i.test(section.videoUrl) && (
                <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200/60">
                  <iframe src={section.videoUrl} title={section.heading || "Product video"} className="aspect-video w-full" loading="lazy" allowFullScreen referrerPolicy="no-referrer" />
                </div>
              )}
              {html && <div className="mkt-article mt-4" dangerouslySetInnerHTML={{ __html: html }} />}
              {section.items.length > 0 && (
                <div className={`mt-6 grid gap-4 ${section.items.length === 1 ? "grid-cols-1" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
                  {section.items.map((item, index) => (
                    <div key={index} className="mkt-card p-5">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5cc8ff]" />
                        <div className="min-w-0">
                          {item.title && <h3 className="mkt-heading text-[15px] font-semibold text-slate-900">{item.title}</h3>}
                          {item.text && <div className="mkt-article mt-1 text-[13.5px]" dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.text) }} />}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {section.ctaLabel && (
                <div className="mt-7">
                  <CtaButton label={section.ctaLabel} preview={preview} />
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
