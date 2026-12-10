export const PAGE_STATUSES = ["draft", "published"] as const;
export type PageStatus = (typeof PAGE_STATUSES)[number];

export const PAGE_MODES = ["builder", "html"] as const;
export type PageMode = (typeof PAGE_MODES)[number];

export const PAGE_THEMES = ["light", "dark"] as const;
export type PageTheme = (typeof PAGE_THEMES)[number];

export const PAGE_BLOCK_TYPES = [
  "hero",
  "richtext",
  "features",
  "product",
  "image",
  "testimonials",
  "faq",
  "cta",
  "html",
] as const;

export type PageBlockType = (typeof PAGE_BLOCK_TYPES)[number];

export const PAGE_BLOCK_LABELS: Record<PageBlockType, string> = {
  hero: "Hero / page top",
  richtext: "Rich text",
  features: "Feature grid",
  product: "Product & price card",
  image: "Image",
  testimonials: "Testimonials",
  faq: "FAQ accordion",
  cta: "Call to action",
  html: "Custom HTML",
};

export const PAGE_BLOCK_DESCRIPTIONS: Record<PageBlockType, string> = {
  hero: "Headline, subheading, buttons and an optional image.",
  richtext: "Free-form copy with HTML allowed.",
  features: "A grid of benefit cards with optional icons.",
  product: "Price, comparison price, bullets and a checkout button.",
  image: "A single full-width image with a caption.",
  testimonials: "Quote cards with a name and role.",
  faq: "Collapsible questions and answers.",
  cta: "A closing call to action on the accent colour.",
  html: "Paste any HTML, embed code or script.",
};

export const DEFAULT_ACCENT = "#4f46e5";
const MAX_BLOCKS = 60;
const MAX_ITEMS = 24;
const MAX_HTML = 500_000;

export type PageItem = {
  title: string;
  description: string;
  icon: string;
  quote: string;
  name: string;
  role: string;
  question: string;
  answer: string;
};

export type PageBlock = {
  id: string;
  type: PageBlockType;
  align: "left" | "center";
  eyebrow: string;
  headline: string;
  subheadline: string;
  imageUrl: string;
  imageAlt: string;
  primaryLabel: string;
  primaryUrl: string;
  secondaryLabel: string;
  secondaryUrl: string;
  note: string;
  heading: string;
  intro: string;
  content: string;
  html: string;
  ctaLabel: string;
  ctaUrl: string;
  price: string;
  compareAt: string;
  priceNote: string;
  badge: string;
  src: string;
  alt: string;
  caption: string;
  bullets: string[];
  items: PageItem[];
};

export type PageDraft = {
  title: string;
  slug: string;
  status: PageStatus;
  mode: PageMode;
  blocks: PageBlock[];
  html: string;
  headCode: string;
  bodyCode: string;
  metaTitle: string;
  metaDescription: string;
  ogImage: string;
  theme: PageTheme;
  accent: string;
  noindex: boolean;
};

export type AdminPage = PageDraft & {
  id: string;
  views: number;
  createdAt: string;
  updatedAt: string;
};

const TEXT_FIELDS = [
  "eyebrow",
  "headline",
  "subheadline",
  "imageUrl",
  "imageAlt",
  "align",
  "primaryLabel",
  "primaryUrl",
  "secondaryLabel",
  "secondaryUrl",
  "note",
  "heading",
  "intro",
  "content",
  "html",
  "ctaLabel",
  "ctaUrl",
  "price",
  "compareAt",
  "priceNote",
  "badge",
  "src",
  "alt",
  "caption",
] as const;

const ITEM_FIELDS = ["title", "description", "icon", "quote", "name", "role", "question", "answer"] as const;

let counter = 0;

export function createBlockId(): string {
  const uuid = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID;
  if (typeof uuid === "function") return uuid.call(globalThis.crypto);
  counter += 1;
  return `block-${Date.now().toString(36)}-${counter}`;
}

export function isPageBlockType(value: unknown): value is PageBlockType {
  return typeof value === "string" && (PAGE_BLOCK_TYPES as readonly string[]).includes(value);
}

function emptyItem(): PageItem {
  return { title: "", description: "", icon: "", quote: "", name: "", role: "", question: "", answer: "" };
}

export function newBlock(type: PageBlockType): PageBlock {
  const blanks: Record<string, string> = {};
  for (const field of TEXT_FIELDS) blanks[field] = "";

  const block = {
    id: createBlockId(),
    type,
    align: "left",
    ...blanks,
    bullets: [] as string[],
    items: [] as PageItem[],
  } as PageBlock;

  switch (type) {
    case "hero":
      block.align = "left";
      block.eyebrow = "New release";
      block.headline = "A product headline that says what it does";
      block.subheadline = "One or two sentences about the problem it solves and who it is for.";
      block.primaryLabel = "Buy now";
      block.primaryUrl = "#checkout";
      block.secondaryLabel = "";
      block.secondaryUrl = "";
      block.note = "Instant download · Lifetime updates";
      break;
    case "richtext":
      block.content = "<h2>Section heading</h2>\n<p>Write anything here. Basic HTML such as lists, links, bold and headings works.</p>";
      break;
    case "features":
      block.heading = "What you get";
      block.intro = "A short line about the value of the offer.";
      block.items = [
        { ...emptyItem(), icon: "⚡", title: "Benefit one", description: "Explain the first outcome in a sentence." },
        { ...emptyItem(), icon: "🧩", title: "Benefit two", description: "Explain the second outcome in a sentence." },
        { ...emptyItem(), icon: "📦", title: "Benefit three", description: "Explain the third outcome in a sentence." },
      ];
      break;
    case "product":
      block.badge = "";
      block.heading = "Get the full package";
      block.intro = "Short description of what is included and why it is worth it.";
      block.price = "$49";
      block.compareAt = "";
      block.priceNote = "One-time payment";
      block.bullets = ["Instant access after checkout", "Works on any device", "Free updates for a year"];
      block.ctaLabel = "Buy now";
      block.ctaUrl = "#checkout";
      break;
    case "image":
      block.caption = "";
      break;
    case "testimonials":
      block.heading = "What customers say";
      block.items = [
        { ...emptyItem(), quote: "This saved me hours in the first week.", name: "Jamie R.", role: "Small business owner" },
        { ...emptyItem(), quote: "Exactly what I needed, and the price is fair.", name: "Priya S.", role: "Freelance designer" },
      ];
      break;
    case "faq":
      block.heading = "Frequently asked questions";
      block.items = [
        { ...emptyItem(), question: "How do I get access?", answer: "Right after checkout you receive a download link by email." },
        { ...emptyItem(), question: "Is this a one-time payment?", answer: "Yes. Pay once and keep access." },
        { ...emptyItem(), question: "Can I get a refund?", answer: "Describe your refund policy here." },
      ];
      break;
    case "cta":
      block.heading = "Ready to get started?";
      block.content = "Add a sentence that makes the next step easy.";
      block.ctaLabel = "Get instant access";
      block.ctaUrl = "#checkout";
      break;
    case "html":
      block.html = "<!-- Paste any HTML, iframe, embed or script here. -->";
      break;
  }

  return block;
}

function text(value: unknown, fallback = "", max = 2000): string {
  return typeof value === "string" ? value.slice(0, max) : fallback;
}

function sanitizeItem(raw: unknown): PageItem {
  const item = emptyItem();
  if (!raw || typeof raw !== "object") return item;
  const source = raw as Record<string, unknown>;
  for (const field of ITEM_FIELDS) item[field] = text(source[field], "", 4000);
  return item;
}

export function sanitizeBlocks(value: unknown): PageBlock[] {
  if (!Array.isArray(value)) return [];

  return value.slice(0, MAX_BLOCKS).flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const source = raw as Record<string, unknown>;
    if (!isPageBlockType(source.type)) return [];

    const block = newBlock(source.type);
    const fields = block as unknown as Record<string, string>;
    block.id = text(source.id, block.id, 80) || block.id;

    for (const field of TEXT_FIELDS) {
      if (typeof source[field] === "string") {
        // Field widths vary; generous cap keeps any pasted copy intact.
        fields[field] = (source[field] as string).slice(0, field === "content" || field === "html" ? MAX_HTML : 4000);
      }
    }

    if (source.align === "center" || source.align === "left") block.align = source.align;

    if (Array.isArray(source.bullets)) {
      block.bullets = source.bullets
        .slice(0, MAX_ITEMS)
        .map((line) => (typeof line === "string" ? line.slice(0, 600) : ""))
        .filter((line) => line.trim().length > 0);
    }

    if (Array.isArray(source.items)) {
      block.items = source.items.slice(0, MAX_ITEMS).map(sanitizeItem);
    }

    return [block];
  });
}

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

export function normalizeSlug(input: unknown): string {
  return String(input ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Slugs that would shadow an existing route or a real file on the site. */
export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "advertise",
  "blog",
  "categories",
  "dashboard",
  "go",
  "login",
  "logout",
  "pricing",
  "register",
  "request-tool",
  "tools",
  "sitemap.xml",
  "robots.txt",
  "favicon.ico",
  "og.jpg",
  "page",
  "pages",
  "new",
  "edit",
]);

export function slugProblem(slug: string): string | null {
  if (!slug) return "Give the page a URL slug.";
  if (slug.length < 2) return "The slug needs at least two characters.";
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    return "Use lowercase letters, numbers and hyphens only (no leading hyphen).";
  }
  if (RESERVED_SLUGS.has(slug)) return `“/${slug}” is used by the site itself. Pick another slug.`;
  return null;
}

export function sanitizePage(input: unknown): PageDraft {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;

  return {
    title: text(source.title, "", 160),
    slug: normalizeSlug(source.slug),
    status: source.status === "published" ? "published" : "draft",
    mode: source.mode === "html" ? "html" : "builder",
    blocks: sanitizeBlocks(source.blocks),
    html: text(source.html, "", MAX_HTML),
    headCode: text(source.headCode, "", 40_000),
    bodyCode: text(source.bodyCode, "", 40_000),
    metaTitle: text(source.metaTitle, "", 160),
    metaDescription: text(source.metaDescription, "", 320),
    ogImage: text(source.ogImage, "", 600),
    theme: source.theme === "dark" ? "dark" : "light",
    accent: typeof source.accent === "string" && HEX_COLOUR.test(source.accent) ? source.accent : DEFAULT_ACCENT,
    noindex: source.noindex === true,
  };
}

function baseDraft(): PageDraft {
  return {
    title: "",
    slug: "",
    status: "draft",
    mode: "builder",
    blocks: [],
    html: "",
    headCode: "",
    bodyCode: "",
    metaTitle: "",
    metaDescription: "",
    ogImage: "",
    theme: "light",
    accent: DEFAULT_ACCENT,
    noindex: false,
  };
}

function block(type: PageBlockType, patch: Partial<PageBlock> = {}): PageBlock {
  return { ...newBlock(type), ...patch, id: createBlockId() };
}

export type PageTemplate = {
  id: string;
  name: string;
  description: string;
  build: () => PageDraft;
};

export const PAGE_TEMPLATES: PageTemplate[] = [
  {
    id: "product-launch",
    name: "Product launch",
    description: "Hero, price card, features, testimonials, FAQ and a closing CTA.",
    build: () => ({
      ...baseDraft(),
      title: "Product launch page",
      metaDescription: "A complete sales page for a single product.",
      blocks: [
        block("hero", {
          eyebrow: "Now available",
          headline: "Everything you need, ready in minutes",
          subheadline:
            "Describe the product in one or two sentences. Say what it is, who it is for and the result it delivers.",
          primaryLabel: "Buy now",
          primaryUrl: "#checkout",
          secondaryLabel: "What's included",
          secondaryUrl: "#features",
          note: "One-time payment · Instant access",
        }),
        block("product", {
          heading: "The complete package",
          intro: "Summarise the offer and what the customer walks away with.",
          price: "$49",
          compareAt: "$79",
          priceNote: "One-time payment, every future update included.",
          bullets: ["Instant access after checkout", "Works on desktop and mobile", "Free updates for a year"],
        }),
        block("features", {
          heading: "Why people buy this",
          intro: "Three short benefits, each with a concrete outcome.",
          items: [
            { ...emptyItem(), icon: "⚡", title: "Saves hours", description: "Replace a repetitive task with one click." },
            { ...emptyItem(), icon: "🎯", title: "Built for a job", description: "It does one thing properly instead of everything badly." },
            { ...emptyItem(), icon: "🔁", title: "Keeps improving", description: "New content and fixes arrive at no extra cost." },
          ],
        }),
        block("testimonials", { heading: "What customers say" }),
        block("faq", { heading: "Questions before you buy" }),
        block("cta", { heading: "Get it now", content: "Pay once, download instantly, and use it forever.", ctaLabel: "Buy now", ctaUrl: "#checkout" }),
      ],
    }),
  },
  {
    id: "digital-download",
    name: "Digital download",
    description: "A short page for an ebook, template pack or printable.",
    build: () => ({
      ...baseDraft(),
      title: "Digital download page",
      metaDescription: "Promote a downloadable file or template pack.",
      blocks: [
        block("hero", {
          eyebrow: "Instant download",
          headline: "The [ebook / template pack] that does the heavy lifting",
          subheadline: "Say exactly what is inside the download and how it helps the buyer.",
          primaryLabel: "Download now",
          primaryUrl: "#checkout",
          note: "PDF + editable files",
        }),
        block("richtext", {
          content:
            "<h2>What's inside</h2>\n<ul><li>Item one and why it matters</li><li>Item two and why it matters</li><li>Item three and why it matters</li></ul>\n<p>Add a short paragraph about who this was made for.</p>",
        }),
        block("product", {
          heading: "Get the download",
          intro: "Files arrive immediately after checkout, plus a copy by email.",
          price: "$19",
          priceNote: "One-time purchase",
          bullets: ["Instant download", "Print-ready files", "Personal and commercial use"],
          ctaLabel: "Buy the pack",
        }),
        block("faq", { heading: "Questions" }),
      ],
    }),
  },
  {
    id: "course",
    name: "Course or membership",
    description: "Hero, curriculum-style features, proof and a price card.",
    build: () => ({
      ...baseDraft(),
      title: "Course page",
      metaDescription: "Sell a course, workshop or membership.",
      blocks: [
        block("hero", {
          eyebrow: "Enrolment open",
          headline: "Learn [skill] without the guesswork",
          subheadline: "Explain the transformation, the length of the course and who it is for.",
          primaryLabel: "Enrol now",
          primaryUrl: "#checkout",
          secondaryLabel: "See the curriculum",
          secondaryUrl: "#features",
        }),
        block("features", {
          heading: "Inside the programme",
          intro: "One card per module or week.",
          items: [
            { ...emptyItem(), icon: "1", title: "Module one", description: "What the first week covers." },
            { ...emptyItem(), icon: "2", title: "Module two", description: "What the second week covers." },
            { ...emptyItem(), icon: "3", title: "Module three", description: "What the third week covers." },
          ],
        }),
        block("product", {
          heading: "Join the course",
          intro: "Lifetime access to every lesson and future updates.",
          price: "$149",
          priceNote: "One-time enrolment",
          bullets: ["Lifetime access", "Private community", "Certificate on completion"],
          ctaLabel: "Enrol now",
        }),
        block("testimonials", { heading: "Student results" }),
        block("faq", { heading: "Course questions" }),
      ],
    }),
  },
  {
    id: "waitlist",
    name: "Waitlist / coming soon",
    description: "A single-screen page with room for a signup form embed.",
    build: () => ({
      ...baseDraft(),
      title: "Coming soon page",
      metaDescription: "Collect interest before launch.",
      blocks: [
        block("hero", {
          align: "center",
          eyebrow: "Launching soon",
          headline: "Something useful is on the way",
          subheadline: "One sentence about what is coming and who it is for.",
          note: "No spam. One email when it launches.",
        }),
        block("html", {
          html:
            "<!-- Paste your signup form embed here (GrooveSell, Mailchimp, ConvertKit, etc.). -->\n<div style=\"max-width:420px;margin:24px auto;padding:24px;border:1px dashed #cbd5e1;border-radius:16px;text-align:center;color:#64748b\">Signup form embed</div>",
        }),
        block("richtext", { content: "<p style=\"text-align:center;color:#64748b\">A short line about why this is worth waiting for.</p>" }),
      ],
    }),
  },
  {
    id: "blank",
    name: "Blank builder page",
    description: "Start empty and add blocks one at a time.",
    build: () => baseDraft(),
  },
  {
    id: "html",
    name: "Paste your own HTML",
    description: "Full HTML document editing with room for GrooveSell head and body code.",
    build: () => ({
      ...baseDraft(),
      title: "Custom HTML page",
      mode: "html",
      html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Your page title</title>
  <meta name="description" content="A sentence describing this page." />
  <style>
    :root { color-scheme: light; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0f172a; background: #ffffff; line-height: 1.6; }
    .wrap { max-width: 820px; margin: 0 auto; padding: 64px 20px; }
    h1 { font-size: clamp(32px, 5vw, 52px); line-height: 1.1; margin: 0 0 16px; letter-spacing: -0.02em; }
    .lead { font-size: 18px; color: #475569; margin: 0 0 32px; }
    .btn { display: inline-block; padding: 14px 24px; border-radius: 999px; background: #4f46e5; color: #fff; text-decoration: none; font-weight: 600; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Your page title</h1>
    <p class="lead">Replace this with your own copy, or paste a complete page you already have.</p>
    <a class="btn" href="#checkout">Buy now</a>
  </div>
</body>
</html>
`,
    }),
  },
];

export function getPageTemplate(id: string): PageTemplate | null {
  return PAGE_TEMPLATES.find((template) => template.id === id) ?? null;
}

export function slugCandidate(base: string, attempt: number): string {
  if (attempt <= 1) return base;
  const suffix = `-${attempt}`;
  return `${base.slice(0, 80 - suffix.length)}${suffix}`;
}
