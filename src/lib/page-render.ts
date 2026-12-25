import { adRotationKey } from "./ad-rotation.ts";
import type { AffiliateOffer, BannerAffiliate } from "./affiliate-pages";
import type { PageBlock, PageDraft, PageItem } from "./pages";

const FONT_STACK =
  'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji"';

export function escapeHtml(value: string): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function attr(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, " ");
}

/** Only http(s), mail, tel, root-relative and hash links are accepted. */
export function safeHref(value: string): string {
  const url = (value ?? "").trim();
  if (!url) return "";
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url)) return url;
  return "";
}

function paragraphs(value: string): string {
  return value
    .split(/\r?\n\s*\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${escapeHtml(part).replace(/\r?\n/g, "<br />")}</p>`)
    .join("");
}

function inlineText(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br />");
}

function button(label: string, url: string, variant: "solid" | "ghost" = "solid"): string {
  const href = safeHref(url);
  if (!label.trim() || !href) return "";
  return `<a class="tt-btn tt-btn--${variant}" href="${attr(href)}">${escapeHtml(label)}</a>`;
}

function sectionHeading(heading: string, intro: string, align: "left" | "center" = "center"): string {
  if (!heading.trim() && !intro.trim()) return "";
  return `<div class="tt-head tt-head--${align}">
    ${heading.trim() ? `<h2>${inlineText(heading)}</h2>` : ""}
    ${intro.trim() ? `<p>${inlineText(intro)}</p>` : ""}
  </div>`;
}

function renderItems(items: PageItem[], pick: (item: PageItem) => string): PageItem[] {
  return items.filter((item) => pick(item).trim().length > 0);
}

function renderHero(block: PageBlock): string {
  const hasImage = Boolean(block.imageUrl.trim());
  const buttons = [button(block.primaryLabel, block.primaryUrl), button(block.secondaryLabel, block.secondaryUrl, "ghost")]
    .filter(Boolean)
    .join("");

  return `<section class="tt-hero${hasImage ? "" : " tt-hero--solo"}">
    <div class="tt-wrap">
      <div class="tt-hero__grid tt-align--${block.align}">
        <div class="tt-hero__copy">
          ${block.eyebrow.trim() ? `<span class="tt-eyebrow">${inlineText(block.eyebrow)}</span>` : ""}
          ${block.headline.trim() ? `<h1>${inlineText(block.headline)}</h1>` : ""}
          ${block.subheadline.trim() ? `<p class="tt-lead">${inlineText(block.subheadline)}</p>` : ""}
          ${buttons ? `<div class="tt-actions">${buttons}</div>` : ""}
          ${block.note.trim() ? `<p class="tt-note">${inlineText(block.note)}</p>` : ""}
        </div>
        ${
          hasImage
            ? `<div class="tt-hero__media"><img src="${attr(block.imageUrl)}" alt="${attr(block.imageAlt)}" loading="eager" /></div>`
            : ""
        }
      </div>
    </div>
  </section>`;
}

function renderFeatures(block: PageBlock): string {
  const items = renderItems(block.items, (item) => item.title || item.description);
  if (!items.length && !block.heading.trim()) return "";

  return `<section class="tt-section" id="features">
    <div class="tt-wrap">
      ${sectionHeading(block.heading, block.intro)}
      <div class="tt-grid tt-grid--features">
        ${items
          .map(
            (item) => `<article class="tt-card">
              ${item.icon.trim() ? `<span class="tt-icon">${escapeHtml(item.icon)}</span>` : ""}
              ${item.title.trim() ? `<h3>${inlineText(item.title)}</h3>` : ""}
              ${item.description.trim() ? `<p>${inlineText(item.description)}</p>` : ""}
            </article>`
          )
          .join("")}
      </div>
    </div>
  </section>`;
}

function renderProduct(block: PageBlock): string {
  const bullets = block.bullets.filter((line) => line.trim().length > 0);
  const hasImage = Boolean(block.imageUrl.trim());
  const compareAt = block.compareAt.trim();

  return `<section class="tt-section" id="checkout">
    <div class="tt-wrap">
      <div class="tt-product">
        ${
          hasImage
            ? `<div class="tt-product__media"><img src="${attr(block.imageUrl)}" alt="${attr(block.imageAlt)}" loading="lazy" /></div>`
            : ""
        }
        <div class="tt-product__body${hasImage ? "" : " tt-product__body--wide"}">
          ${block.badge.trim() ? `<span class="tt-badge">${inlineText(block.badge)}</span>` : ""}
          ${block.heading.trim() ? `<h2>${inlineText(block.heading)}</h2>` : ""}
          ${block.intro.trim() ? `<p class="tt-muted">${inlineText(block.intro)}</p>` : ""}
          ${
            block.price.trim() || compareAt
              ? `<p class="tt-price">
                  ${block.price.trim() ? `<span class="tt-price__now">${escapeHtml(block.price)}</span>` : ""}
                  ${compareAt ? `<span class="tt-price__was">${escapeHtml(compareAt)}</span>` : ""}
                  ${block.priceNote.trim() ? `<span class="tt-price__note">${inlineText(block.priceNote)}</span>` : ""}
                </p>`
              : ""
          }
          ${
            bullets.length
              ? `<ul class="tt-checks">${bullets.map((line) => `<li>${inlineText(line)}</li>`).join("")}</ul>`
              : ""
          }
          ${button(block.ctaLabel || "Buy now", block.ctaUrl)}
        </div>
      </div>
    </div>
  </section>`;
}

function renderImage(block: PageBlock): string {
  const src = block.src.trim() || block.imageUrl.trim();
  if (!src) return "";
  return `<section class="tt-section tt-section--tight">
    <div class="tt-wrap">
      <figure class="tt-figure">
        <img src="${attr(src)}" alt="${attr(block.alt)}" loading="lazy" />
        ${block.caption.trim() ? `<figcaption>${inlineText(block.caption)}</figcaption>` : ""}
      </figure>
    </div>
  </section>`;
}

function renderTestimonials(block: PageBlock): string {
  const items = renderItems(block.items, (item) => item.quote);
  if (!items.length) return "";
  return `<section class="tt-section">
    <div class="tt-wrap">
      ${sectionHeading(block.heading, block.intro)}
      <div class="tt-grid tt-grid--quotes">
        ${items
          .map(
            (item) => `<figure class="tt-quote">
              <blockquote>${paragraphs(item.quote)}</blockquote>
              ${
                item.name.trim() || item.role.trim()
                  ? `<figcaption>
                      ${item.name.trim() ? `<strong>${inlineText(item.name)}</strong>` : ""}
                      ${item.role.trim() ? `<span>${inlineText(item.role)}</span>` : ""}
                    </figcaption>`
                  : ""
              }
            </figure>`
          )
          .join("")}
      </div>
    </div>
  </section>`;
}

function renderFaq(block: PageBlock): string {
  const items = renderItems(block.items, (item) => item.question);
  if (!items.length) return "";
  return `<section class="tt-section">
    <div class="tt-wrap tt-wrap--narrow">
      ${sectionHeading(block.heading, block.intro)}
      <div class="tt-faq">
        ${items
          .map(
            (item) => `<details>
              <summary><span>${inlineText(item.question)}</span><span class="tt-faq__plus" aria-hidden="true">+</span></summary>
              <div class="tt-faq__answer">${paragraphs(item.answer)}</div>
            </details>`
          )
          .join("")}
      </div>
    </div>
  </section>`;
}

function renderCta(block: PageBlock): string {
  if (!block.heading.trim() && !block.content.trim() && !block.ctaLabel.trim()) return "";
  return `<section class="tt-section">
    <div class="tt-wrap">
      <div class="tt-cta">
        ${block.heading.trim() ? `<h2>${inlineText(block.heading)}</h2>` : ""}
        ${block.content.trim() ? `<p>${inlineText(block.content)}</p>` : ""}
        ${button(block.ctaLabel, block.ctaUrl)}
      </div>
    </div>
  </section>`;
}

function renderBlock(block: PageBlock): string {
  switch (block.type) {
    case "hero":
      return renderHero(block);
    case "richtext":
      return block.content.trim() ? `<section class="tt-section"><div class="tt-wrap tt-wrap--narrow tt-prose">${block.content}</div></section>` : "";
    case "features":
      return renderFeatures(block);
    case "product":
      return renderProduct(block);
    case "image":
      return renderImage(block);
    case "testimonials":
      return renderTestimonials(block);
    case "faq":
      return renderFaq(block);
    case "cta":
      return renderCta(block);
    case "html":
      return block.html.trim() ? `<div class="tt-html">${block.html}</div>` : "";
    default:
      return "";
  }
}

function pageCss(accent: string, theme: "light" | "dark"): string {
  const dark = theme === "dark";
  return `:root{
  --accent:${accent};
  --ink:${dark ? "#f8fafc" : "#0f172a"};
  --muted:${dark ? "#a6b0c3" : "#5b6478"};
  --bg:${dark ? "#0b1120" : "#ffffff"};
  --panel:${dark ? "#131b2c" : "#f7f8fc"};
  --line:${dark ? "#26314a" : "#e6e9f2"};
  --accent-ink:#ffffff;
  color-scheme:${dark ? "dark" : "light"};
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:${FONT_STACK};font-size:17px;line-height:1.65;-webkit-font-smoothing:antialiased}
img{max-width:100%;height:auto;display:block}
a{color:inherit}
.tt-wrap{width:100%;max-width:1080px;margin:0 auto;padding:0 22px}
.tt-wrap--narrow{max-width:760px}
.tt-section{padding:clamp(48px,7vw,84px) 0}
.tt-section--tight{padding:clamp(24px,4vw,48px) 0}
h1,h2,h3{letter-spacing:-0.02em;line-height:1.12;margin:0}
h1{font-size:clamp(34px,5.4vw,60px);font-weight:700}
h2{font-size:clamp(26px,3.4vw,38px);font-weight:700}
h3{font-size:18px;font-weight:650}
p{margin:0}
.tt-hero{padding:clamp(44px,7vw,88px) 0 clamp(32px,5vw,64px);position:relative;overflow:hidden}
.tt-hero::before{content:"";position:absolute;inset:-40% 40% 40% -20%;background:radial-gradient(closest-side,color-mix(in srgb,var(--accent) 22%,transparent),transparent);pointer-events:none}
.tt-hero__grid{position:relative;display:grid;gap:clamp(28px,5vw,56px);align-items:center}
.tt-hero__grid:not(.tt-hero--solo){} 
@media (min-width:900px){.tt-hero__grid{grid-template-columns:1.05fr .95fr}.tt-hero--solo .tt-hero__grid{grid-template-columns:1fr}}
.tt-hero__copy{max-width:640px}
.tt-align--center{text-align:center;justify-items:center}
.tt-align--center .tt-hero__copy{margin:0 auto}
.tt-eyebrow{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent);font-size:12px;font-weight:650;letter-spacing:.05em;text-transform:uppercase;margin-bottom:18px}
.tt-lead{margin-top:18px;font-size:clamp(17px,2.1vw,20px);color:var(--muted);max-width:60ch}
.tt-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
.tt-align--center .tt-actions{justify-content:center}
.tt-note{margin-top:16px;font-size:13px;color:var(--muted)}
.tt-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:14px 26px;border-radius:999px;font-weight:650;font-size:16px;text-decoration:none;transition:transform .15s ease,box-shadow .15s ease,background .15s ease}
.tt-btn:hover{transform:translateY(-1px)}
.tt-btn--solid{background:var(--accent);color:var(--accent-ink);box-shadow:0 10px 26px -10px var(--accent)}
.tt-btn--ghost{background:transparent;color:var(--ink);border:1px solid var(--line)}
.tt-btn--ghost:hover{border-color:var(--accent);color:var(--accent)}
.tt-hero__media img{width:100%;border-radius:22px;border:1px solid var(--line);box-shadow:0 30px 60px -30px rgba(15,23,42,.35);object-fit:cover}
.tt-head{max-width:680px;margin:0 auto clamp(28px,4vw,44px)}
.tt-head p{margin-top:14px;color:var(--muted);font-size:18px}
.tt-head--left{margin-left:0;text-align:left}
.tt-head--center{text-align:center}
.tt-grid{display:grid;gap:20px}
.tt-grid--features{grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.tt-grid--quotes{grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}
.tt-card{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:26px}
.tt-card p{margin-top:10px;color:var(--muted);font-size:15.5px}
.tt-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent);font-size:20px;font-weight:700;margin-bottom:16px}
.tt-muted{color:var(--muted)}
.tt-product{display:grid;gap:clamp(24px,4vw,48px);align-items:center;background:var(--panel);border:1px solid var(--line);border-radius:26px;padding:clamp(22px,4vw,40px)}
@media (min-width:900px){.tt-product{grid-template-columns:1fr 1fr}}
.tt-product__media img{width:100%;border-radius:18px;border:1px solid var(--line)}
.tt-product__body h2{font-size:clamp(24px,3vw,34px)}
.tt-product__body .tt-muted{margin-top:12px}
.tt-product__body--wide{grid-column:1/-1;max-width:640px;margin:0 auto}
.tt-badge{display:inline-block;padding:5px 12px;border-radius:999px;background:var(--accent);color:var(--accent-ink);font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:16px}
.tt-price{display:flex;flex-wrap:wrap;align-items:baseline;gap:12px;margin-top:22px}
.tt-price__now{font-size:clamp(34px,4vw,44px);font-weight:750;letter-spacing:-0.03em}
.tt-price__was{font-size:20px;color:var(--muted);text-decoration:line-through}
.tt-price__note{flex-basis:100%;font-size:13px;color:var(--muted)}
.tt-checks{list-style:none;margin:22px 0;padding:0;display:grid;gap:10px}
.tt-checks li{position:relative;padding-left:30px;font-size:15.5px}
.tt-checks li::before{content:"";position:absolute;left:0;top:5px;width:18px;height:18px;border-radius:50%;background:color-mix(in srgb,var(--accent) 16%,transparent);box-shadow:inset 0 0 0 2px var(--accent)}
.tt-checks li::after{content:"";position:absolute;left:5px;top:10px;width:8px;height:4px;border-left:2px solid var(--accent);border-bottom:2px solid var(--accent);transform:rotate(-45deg)}
.tt-figure{margin:0}
.tt-figure img{width:100%;border-radius:20px;border:1px solid var(--line)}
.tt-figure figcaption{margin-top:12px;text-align:center;font-size:13.5px;color:var(--muted)}
.tt-quote{margin:0;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:26px}
.tt-quote blockquote{margin:0;font-size:16.5px}
.tt-quote blockquote p+p{margin-top:12px}
.tt-quote figcaption{display:flex;flex-direction:column;margin-top:18px;font-size:13.5px;color:var(--muted)}
.tt-quote figcaption strong{color:var(--ink);font-size:14px}
.tt-faq{display:grid;gap:12px}
.tt-faq details{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px 20px}
.tt-faq summary{display:flex;align-items:center;justify-content:space-between;gap:16px;cursor:pointer;font-weight:600;font-size:16px;list-style:none}
.tt-faq summary::-webkit-details-marker{display:none}
.tt-faq__plus{color:var(--accent);font-size:22px;line-height:1;transition:transform .2s ease}
.tt-faq details[open] .tt-faq__plus{transform:rotate(45deg)}
.tt-faq__answer{margin-top:14px;color:var(--muted);font-size:15.5px;display:grid;gap:12px}
.tt-cta{background:linear-gradient(135deg,var(--accent),color-mix(in srgb,var(--accent) 55%,#0f172a));color:#fff;border-radius:26px;padding:clamp(32px,5vw,60px);text-align:center}
.tt-cta h2{color:#fff}
.tt-cta p{margin-top:14px;color:rgba(255,255,255,.85);max-width:56ch;margin-left:auto;margin-right:auto}
.tt-cta .tt-btn{margin-top:26px;background:#fff;color:#111827}
.tt-prose h2{margin-bottom:16px}
.tt-prose h3{margin:28px 0 10px}
.tt-prose p{margin-top:14px;color:var(--muted)}
.tt-prose ul,.tt-prose ol{margin:16px 0;padding-left:22px;color:var(--muted);display:grid;gap:8px}
.tt-prose a{color:var(--accent);font-weight:600}
.tt-prose blockquote{margin:20px 0;padding-left:18px;border-left:3px solid var(--accent);font-size:18px;color:var(--ink)}
.tt-prose img{border-radius:16px;margin:20px 0}
.tt-prose code{background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:2px 6px;font-size:.9em}
@media (max-width:640px){.tt-section{padding:44px 0}.tt-hero{padding-top:36px}}`;
}

function absoluteUrl(value: string, siteUrl: string): string {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (!siteUrl) return value;
  return `${siteUrl}${value.startsWith("/") ? "" : "/"}${value}`;
}

function headMeta(page: PageDraft, siteUrl: string): string {
  const title = page.metaTitle.trim() || page.title.trim() || "Untitled page";
  const canonical = siteUrl && page.slug ? `${siteUrl}/${page.slug}` : "";
  // Uploaded images are stored as root-relative paths; crawlers need absolute URLs.
  const ogImage = absoluteUrl(page.ogImage.trim(), siteUrl) || (siteUrl ? `${siteUrl}/og.jpg` : "");

  return [
    `<title>${escapeHtml(title)}</title>`,
    page.metaDescription.trim() ? `<meta name="description" content="${attr(page.metaDescription)}" />` : "",
    canonical ? `<link rel="canonical" href="${attr(canonical)}" />` : "",
    page.noindex ? '<meta name="robots" content="noindex, nofollow" />' : "",
    '<meta property="og:type" content="website" />',
    `<meta property="og:title" content="${attr(title)}" />`,
    page.metaDescription.trim() ? `<meta property="og:description" content="${attr(page.metaDescription)}" />` : "",
    canonical ? `<meta property="og:url" content="${attr(canonical)}" />` : "",
    ogImage ? `<meta property="og:image" content="${attr(ogImage)}" />` : "",
    '<meta name="twitter:card" content="summary_large_image" />',
  ]
    .filter(Boolean)
    .join("\n  ");
}

function injectHead(html: string, extra: string): string {
  if (!extra.trim()) return html;
  if (/<\/head\s*>/i.test(html)) {
    return html.replace(/<\/head\s*>/i, () => `\n${extra}\n</head>`);
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, (match) => `${match}\n${extra}`);
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html([^>]*)>/i, (match) => `${match}\n<head>${extra}</head>`);
  }
  return `${extra}\n${html}`;
}

function injectBody(html: string, extra: string): string {
  if (!extra.trim()) return html;
  if (/<\/body\s*>/i.test(html)) {
    return html.replace(/<\/body\s*>/i, () => `\n${extra}\n</body>`);
  }
  return `${html}\n${extra}`;
}

/** Floating affiliate card HTML for landing pages, which are rendered without React. */
export function renderAffiliateCard(affiliates: AffiliateOffer[] = []): string {
  const items = affiliates.slice(0, 6);
  if (items.length === 0) return "";

  const cards = items
    .map((item, index) => {
      const href = `/go/${encodeURIComponent(item.id)}`;
      const initial = escapeHtml((item.name.trim().charAt(0) || "?").toUpperCase());
      const media = item.imageUrl
        ? `<img src="${attr(item.imageUrl)}" alt="" style="width:56px;height:56px;border-radius:14px;object-fit:cover;border:1px solid #e2e8f0;flex-shrink:0" />`
        : `<span style="display:grid;place-items:center;width:56px;height:56px;border-radius:14px;background:linear-gradient(135deg,#6366f1,#7c3aed);color:#fff;font:600 20px/1 ${FONT_STACK};flex-shrink:0">${initial}</span>`;
      return `<div data-tt-offer style="display:${index === 0 ? "flex" : "none"};gap:14px;padding:16px 40px 16px 16px">
        ${media}
        <div style="min-width:0;text-align:left">
          <p style="margin:0;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8">Sponsored</p>
          <p style="margin:2px 0 0;font-size:14px;font-weight:600;color:#0f172a">${escapeHtml(item.name)}</p>
          ${item.description ? `<p style="margin:2px 0 0;font-size:12px;line-height:1.45;color:#64748b">${escapeHtml(item.description)}</p>` : ""}
          <a href="${attr(href)}" target="_blank" rel="noopener noreferrer sponsored" style="display:inline-block;margin-top:8px;font-size:12px;font-weight:600;color:#4f46e5;text-decoration:none">${escapeHtml(item.ctaText || "Learn more")} →</a>
        </div>
      </div>`;
    })
    .join("");

  const nav =
    items.length > 1
      ? `<div style="display:flex;align-items:center;justify-content:space-between;border-top:1px solid #f1f5f9;background:#f8fafc;padding:6px 16px"><span style="font-size:10px;color:#94a3b8"><span data-tt-count>1</span> of ${items.length}</span><button type="button" data-tt-next style="background:none;border:0;cursor:pointer;font:600 10px/1 ${FONT_STACK};color:#64748b">Next offer →</button></div>`
      : "";
  const rotationKey = JSON.stringify(adRotationKey("floating"));

  return `<aside id="tt-floating-offer" aria-label="Sponsored offer" style="position:fixed;right:20px;bottom:20px;z-index:30;width:min(360px,calc(100vw - 32px));overflow:hidden;border:1px solid #e2e8f0;border-radius:18px;background:rgba(255,255,255,.97);box-shadow:0 24px 48px -12px rgba(15,23,42,.25);font-family:${FONT_STACK};line-height:1.4;color:#0f172a">
    <button type="button" data-tt-close aria-label="Dismiss sponsored card" style="position:absolute;top:10px;right:10px;width:28px;height:28px;border:0;border-radius:8px;background:transparent;color:#94a3b8;font-size:16px;line-height:1;cursor:pointer">×</button>
    ${cards}
    ${nav}
  </aside>
  <script>(function(){var host=document.getElementById("tt-floating-offer");if(!host)return;var items=host.querySelectorAll("[data-tt-offer]");var count=host.querySelector("[data-tt-count]");var key=${rotationKey};var i=0;if(items.length>1){try{var raw=localStorage.getItem(key);var last=raw===null?NaN:parseInt(raw,10);if(isFinite(last)){i=((last+1)%items.length+items.length)%items.length;}localStorage.setItem(key,String(i));}catch(e){}for(var k=0;k<items.length;k++){items[k].style.display=k===i?"flex":"none";}if(count){count.textContent=String(i+1);}}var next=host.querySelector("[data-tt-next]");if(next){next.addEventListener("click",function(){if(items.length<2)return;items[i].style.display="none";i=(i+1)%items.length;items[i].style.display="flex";if(count)count.textContent=String(i+1);try{localStorage.setItem(key,String(i));}catch(e){}});}var close=host.querySelector("[data-tt-close]");if(close){close.addEventListener("click",function(){host.remove();});}})();</script>`;
}

/** A slim sponsored banner for landing pages, above the page end. */
export function renderAffiliateBanner(banners: BannerAffiliate[] = [], index = 0): string {
  const items = banners.filter((item) => item.bannerImageUrl.trim().length > 0);
  if (items.length === 0) return "";
  const item = items[((index % items.length) + items.length) % items.length];
  const href = `/go/${encodeURIComponent(item.id)}`;

  return `<section aria-label="Sponsored banner" style="max-width:1080px;margin:48px auto 0;padding:0 22px;font-family:${FONT_STACK}">
    <div style="overflow:hidden;border:1px solid var(--line,#e2e8f0);border-radius:18px;background:var(--panel,#ffffff)">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 16px;border-bottom:1px solid var(--line,#e2e8f0)">
        <span style="font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8">Sponsored</span>
        <a href="${attr(href)}" target="_blank" rel="noopener noreferrer sponsored" style="font-size:11px;font-weight:600;color:var(--accent,#4f46e5);text-decoration:none">${escapeHtml(item.ctaText || "Learn more")} →</a>
      </div>
      <a href="${attr(href)}" target="_blank" rel="noopener noreferrer sponsored" style="display:flex;align-items:center;justify-content:center;padding:10px;background:var(--panel,#f8fafc)">
        <img src="${attr(item.bannerImageUrl)}" alt="${attr(item.name)}" style="display:block;max-width:100%;height:auto;max-height:160px;border-radius:12px" />
      </a>
    </div>
  </section>`;
}

/** A finished HTML document for a page, with GrowSell head/body code where it belongs. */
export function renderPage(
  page: PageDraft,
  options: { siteUrl?: string; affiliates?: AffiliateOffer[]; banners?: BannerAffiliate[]; bannerIndex?: number } = {}
): string {
  const siteUrl = (options.siteUrl ?? "").replace(/\/+$/, "");
  const head = headMeta(page, siteUrl);
  const extra = `${renderAffiliateBanner(options.banners ?? [], options.bannerIndex ?? 0)}${renderAffiliateCard(options.affiliates ?? [])}`;

  if (page.mode === "html") {
    const source = page.html.trim();
    if (!source) {
      return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />${head}</head><body style="font-family:${FONT_STACK};padding:48px;color:#475569">This page is empty. Add HTML in the builder.</body></html>`;
    }

    if (/<html[\s>]/i.test(source)) {
      return injectBody(injectHead(source, page.headCode), `${page.bodyCode}${extra}`);
    }

    const shell = `<!DOCTYPE html>
<html lang="en" data-theme="${page.theme}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  ${head}
  <style>body{margin:0;background:${page.theme === "dark" ? "#0b1120" : "#ffffff"};color:${page.theme === "dark" ? "#f8fafc" : "#0f172a"};font-family:${FONT_STACK};line-height:1.65}img{max-width:100%;height:auto}</style>
  ${page.headCode}
</head>
<body>
${source}
${page.bodyCode}
${extra}
</body>
</html>`;
    return shell;
  }

  const body = page.blocks.map(renderBlock).join("\n");

  return `<!DOCTYPE html>
<html lang="en" data-theme="${page.theme}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  ${head}
  <style>
${pageCss(page.accent, page.theme)}
  </style>
  ${page.headCode}
</head>
<body>
${body || `<section class="tt-section"><div class="tt-wrap tt-wrap--narrow"><h1>${escapeHtml(page.title || "Untitled page")}</h1></div></section>`}
${page.bodyCode}
${extra}
</body>
</html>`;
}

/** A minimal, unbranded 404/500 document for slugs that do not resolve. */
export function renderStatusPage(options: {
  status: number;
  title: string;
  message: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>${escapeHtml(options.title)}</title>
  <style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f8fafc;color:#0f172a;font-family:${FONT_STACK};padding:32px;text-align:center}a{color:#4f46e5;font-weight:600;text-decoration:none}h1{font-size:clamp(28px,5vw,44px);margin:0 0 12px;letter-spacing:-.02em}p{color:#64748b;margin:0 0 24px;max-width:46ch}</style>
</head>
<body>
  <main>
    <h1>${escapeHtml(options.title)}</h1>
    <p>${escapeHtml(options.message)}</p>
    <a href="/">Back to TryTools</a>
  </main>
</body>
</html>`;
}
