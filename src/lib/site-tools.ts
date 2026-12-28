/**
 * Pure helpers for the site and marketing tools (tools 91, 98, 99 and 100):
 * a rule-based chat widget, thumbnail analysis, keyword ideas and speed checks.
 * Nothing here touches the DOM, so the same code runs in the browser and in tests.
 */

/* ------------------------------------------------------------------ */
/* 91. AI Chatbot Builder (rule-based chat widget)                     */
/* ------------------------------------------------------------------ */

export type ChatRule = { id: string; keywords: string[]; answer: string };

export type ChatbotConfig = {
  name: string;
  welcome: string;
  accent: string;
  fallback: string;
  rules: ChatRule[];
};

export type ChatRuleInput = { id?: string; keywords: string | string[]; answer: string };

export type ChatbotConfigInput = {
  name?: string;
  welcome?: string;
  accent?: string;
  fallback?: string;
  rules?: ChatRuleInput[];
};

export const CHATBOT_ACCENTS: { name: string; value: string }[] = [
  { name: "Blue", value: "#0052ff" },
  { name: "Emerald", value: "#059669" },
  { name: "Violet", value: "#7c3aed" },
  { name: "Rose", value: "#e11d48" },
  { name: "Amber", value: "#d97706" },
  { name: "Slate", value: "#0f172a" },
];

export const DEFAULT_CHATBOT: ChatbotConfig = {
  name: "Site Assistant",
  welcome: "Hi! Ask me about prices, delivery or opening hours.",
  accent: "#0052ff",
  fallback: "Sorry, I do not know that one yet. Leave your email and a person will reply.",
  rules: [
    {
      id: "rule-1",
      keywords: ["price", "cost", "how much"],
      answer: "Our Starter plan is $19 a month and includes one website. The Pro plan is $49 a month.",
    },
    {
      id: "rule-2",
      keywords: ["hours", "open", "opening"],
      answer: "Our support team replies Monday to Friday, from 9:00 to 18:00.",
    },
    {
      id: "rule-3",
      keywords: ["shipping", "delivery", "ship"],
      answer: "Orders ship in 1 to 2 working days. Delivery is free over $50.",
    },
  ],
};

function cleanText(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

/** Turns "price, cost, how much" into ["price", "cost", "how much"]. */
export function normalizeKeywords(input: string | string[]): string[] {
  const raw = Array.isArray(input) ? input.join(",") : String(input ?? "");
  const out: string[] = [];
  for (const part of raw.split(/[,\n;]+/)) {
    const word = part.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60);
    if (word && !out.includes(word)) out.push(word);
    if (out.length >= 25) break;
  }
  return out;
}

/** Fills blanks with defaults, drops empty rules and keeps the accent a hex colour. */
export function sanitizeConfig(input?: ChatbotConfigInput | null): ChatbotConfig {
  const name = cleanText(input?.name, 60) || DEFAULT_CHATBOT.name;
  const welcome = cleanText(input?.welcome, 300) || DEFAULT_CHATBOT.welcome;
  const fallback = cleanText(input?.fallback, 300) || DEFAULT_CHATBOT.fallback;
  const accentRaw = cleanText(input?.accent, 7);
  const accent = /^#[0-9a-fA-F]{6}$/.test(accentRaw) ? accentRaw.toLowerCase() : DEFAULT_CHATBOT.accent;
  const source = Array.isArray(input?.rules) ? input.rules : DEFAULT_CHATBOT.rules;
  const rules: ChatRule[] = [];
  source.forEach((rule, index) => {
    if (rules.length >= 40) return;
    const keywords = normalizeKeywords(Array.isArray(rule.keywords) ? rule.keywords : String(rule.keywords ?? ""));
    const answer = cleanText(rule.answer, 600);
    if (keywords.length === 0 || !answer) return;
    const id = cleanText(rule.id, 40) || `rule-${index + 1}`;
    rules.push({ id, keywords, answer });
  });
  return { name, welcome, accent, fallback, rules };
}

/**
 * Picks the rule with the most keyword hits in the message.
 * Keywords match as case-insensitive substrings. Ties go to the first rule.
 */
export function matchRule(message: string, rules: ChatRule[]): ChatRule | null {
  const text = String(message ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!text) return null;
  let best: ChatRule | null = null;
  let bestScore = 0;
  for (const rule of rules) {
    let score = 0;
    for (const keyword of rule.keywords) {
      const word = String(keyword ?? "").toLowerCase().replace(/\s+/g, " ").trim();
      if (word && text.includes(word)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = rule;
    }
  }
  return best;
}

export function answerMessage(message: string, config: ChatbotConfigInput): string {
  const safe = sanitizeConfig(config);
  const rule = matchRule(message, safe.rules);
  return rule ? rule.answer : safe.fallback;
}

/** JSON that is safe to place inside an inline <script> tag. */
export function escapeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** A copy-paste <script> snippet that adds a floating chat bubble to any page. */
export function buildChatbotEmbed(config: ChatbotConfigInput): string {
  const safe = sanitizeConfig(config);
  const json = escapeJsonForScript({
    name: safe.name,
    welcome: safe.welcome,
    accent: safe.accent,
    fallback: safe.fallback,
    rules: safe.rules,
  });
  const code = `(function () {
  var config = ${json};
  if (window.__ttChatWidgetLoaded) return;
  window.__ttChatWidgetLoaded = true;
  var accent = config.accent || "#0052ff";
  var style = document.createElement("style");
  style.textContent = "#tt-chat-btn{position:fixed;right:18px;bottom:18px;z-index:2147483000;border:0;border-radius:999px;padding:12px 18px;background:" + accent + ";color:#fff;font:600 14px/1.2 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;cursor:pointer;box-shadow:0 10px 30px rgba(15,23,42,.28)}#tt-chat-btn:hover{filter:brightness(1.08)}#tt-chat-panel{position:fixed;right:18px;bottom:72px;z-index:2147483000;width:min(340px,calc(100vw - 24px));max-height:min(480px,calc(100vh - 100px));display:none;flex-direction:column;background:#fff;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 24px 64px rgba(15,23,42,.28);font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif}#tt-chat-panel.tt-open{display:flex}#tt-chat-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;background:" + accent + ";color:#fff;font-weight:700}#tt-chat-close{border:0;background:transparent;color:#fff;font-size:20px;line-height:1;cursor:pointer;padding:0 4px}#tt-chat-log{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;min-height:160px}#tt-chat-log p{margin:0;padding:8px 11px;border-radius:12px;max-width:85%;white-space:pre-wrap;word-wrap:break-word}#tt-chat-log .tt-bot{background:#f1f5f9;color:#0f172a;align-self:flex-start}#tt-chat-log .tt-user{background:" + accent + ";color:#fff;align-self:flex-end}#tt-chat-form{display:flex;gap:8px;padding:10px;border-top:1px solid #e2e8f0}#tt-chat-input{flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;font:inherit;color:#0f172a;background:#fff}#tt-chat-send{border:0;border-radius:10px;padding:8px 12px;background:" + accent + ";color:#fff;font:600 13px/1.2 inherit;cursor:pointer}";
  document.head.appendChild(style);
  function el(tag, cls, text) { var node = document.createElement(tag); if (cls) node.className = cls; if (text != null) node.textContent = text; return node; }
  function norm(value) { return String(value || "").toLowerCase().replace(/\\s+/g, " ").trim(); }
  function reply(message) { var text = norm(message); var best = null; var bestScore = 0; for (var i = 0; i < config.rules.length; i++) { var rule = config.rules[i]; var score = 0; for (var j = 0; j < rule.keywords.length; j++) { var word = norm(rule.keywords[j]); if (word && text.indexOf(word) !== -1) score++; } if (score > bestScore) { bestScore = score; best = rule; } } return best ? best.answer : config.fallback; }
  var btn = el("button", "", config.name || "Chat"); btn.id = "tt-chat-btn"; btn.type = "button"; btn.setAttribute("aria-label", "Open chat with " + (config.name || "the assistant"));
  var panel = el("div"); panel.id = "tt-chat-panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", config.name || "Chat");
  var head = el("div"); head.id = "tt-chat-head"; head.appendChild(el("span", "", config.name || "Chat"));
  var close = el("button", "", "\\u00d7"); close.id = "tt-chat-close"; close.type = "button"; close.setAttribute("aria-label", "Close chat"); head.appendChild(close);
  var log = el("div"); log.id = "tt-chat-log"; log.setAttribute("aria-live", "polite");
  function add(role, text) { var p = el("p", role === "user" ? "tt-user" : "tt-bot", text); log.appendChild(p); log.scrollTop = log.scrollHeight; }
  add("bot", config.welcome);
  var form = el("form"); form.id = "tt-chat-form";
  var input = el("input"); input.id = "tt-chat-input"; input.type = "text"; input.placeholder = "Type a message"; input.setAttribute("aria-label", "Message"); input.autocomplete = "off";
  var send = el("button", "", "Send"); send.id = "tt-chat-send"; send.type = "submit";
  form.appendChild(input); form.appendChild(send);
  form.addEventListener("submit", function (event) { event.preventDefault(); var text = input.value.trim(); if (!text) return; add("user", text); input.value = ""; add("bot", reply(text)); });
  panel.appendChild(head); panel.appendChild(log); panel.appendChild(form);
  btn.addEventListener("click", function () { panel.classList.toggle("tt-open"); if (panel.classList.contains("tt-open")) input.focus(); });
  close.addEventListener("click", function () { panel.classList.remove("tt-open"); });
  document.body.appendChild(btn); document.body.appendChild(panel);
})();`;
  return [
    "<!-- TryTools chat widget. Paste this code at the end of the page body. -->",
    "<script>",
    code,
    "<" + "/script>",
  ].join("\n");
}

/** A small demo page that shows the chat widget on its own. */
export function buildChatbotDemoHtml(config: ChatbotConfigInput): string {
  const safe = sanitizeConfig(config);
  const snippet = buildChatbotEmbed(safe);
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(safe.name)} chat demo</title>`,
    "<style>body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#f8fafc;color:#0f172a;padding:40px 20px}main{max-width:640px;margin:0 auto}h1{margin:0 0 8px;font-size:28px}p{color:#475569;line-height:1.6}</style>",
    "</head>",
    "<body>",
    "<main>",
    `<h1>${escapeHtml(safe.name)}</h1>`,
    `<p>${escapeHtml(safe.welcome)}</p>`,
    "<p>This demo page shows your chat widget. Open the chat button in the bottom right corner. Copy the embed code from the tool and paste it on your own site.</p>",
    "</main>",
    snippet,
    "</body>",
    "</html>",
  ].join("\n");
}

/* ------------------------------------------------------------------ */
/* 98. YouTube Thumbnail Analyzer                                      */
/* ------------------------------------------------------------------ */

export const THUMBNAIL_GUIDE = { width: 1280, height: 720, maxBytes: 2 * 1024 * 1024 };

export type ThumbnailDimensions = {
  width: number;
  height: number;
  aspect: number;
  megapixels: number;
  is16by9: boolean;
  isRecommendedSize: boolean;
  notes: string[];
};

export type ThumbnailMetrics = {
  /** Average luminance, 0 to 100 %. */
  brightness: number;
  /** Luminance spread, 0 to 100. */
  contrast: number;
  /** Average saturation, 0 to 100 %. */
  saturation: number;
  /** Edge density, 0 to 100. Higher means more detail. */
  busyness: number;
  /** Share of near-black pixels (luminance under 24), in %. */
  darkShare: number;
  /** Share of near-white pixels (luminance over 232), in %. */
  lightShare: number;
};

export type ThumbnailAnalysis = {
  dimensions: ThumbnailDimensions;
  metrics: ThumbnailMetrics;
  score: number;
  tips: string[];
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function thumbnailDimensionsCheck(width: number, height: number): ThumbnailDimensions {
  const w = Math.max(1, Math.round(Number(width) || 0));
  const h = Math.max(1, Math.round(Number(height) || 0));
  const ratio = w / h;
  const is16by9 = Math.abs(ratio - 16 / 9) <= 0.02;
  const isRecommendedSize = w === THUMBNAIL_GUIDE.width && h === THUMBNAIL_GUIDE.height;
  const notes: string[] = [];
  if (!is16by9) notes.push("YouTube thumbnails use a 16:9 shape. Use 1280 × 720 pixels.");
  if (!isRecommendedSize) notes.push("1280 × 720 pixels is the recommended size.");
  if (Math.max(w, h) < 640) notes.push("This image is small and may look soft on a large screen.");
  return {
    width: w,
    height: h,
    aspect: Math.round(ratio * 100) / 100,
    megapixels: Math.round(((w * h) / 1_000_000) * 100) / 100,
    is16by9,
    isRecommendedSize,
    notes,
  };
}

/**
 * Reads RGBA pixels (0 to 255 each) and scores the picture.
 *
 * Score weights (total 100):
 *   brightness 20  - full marks for an average brightness of 35 to 75 %
 *   contrast 20    - full marks from a luminance spread of 64 (mapped to 55)
 *   saturation 15  - full marks from 35 % average saturation
 *   busyness 15    - full marks up to 60, fading to zero at 90
 *   exposure 10    - falls when over 40 % near-black or over 25 % near-white
 *   aspect 10      - 16:9 shape (5 when close)
 *   resolution 10  - 1280 × 720 or larger
 *
 * width and height describe the pixel buffer. Pass `original` when the buffer
 * is a downscaled copy, so the shape and resolution checks use the real size.
 */
export function analyzePixels(
  pixels: ArrayLike<number>,
  width: number,
  height: number,
  original?: { width: number; height: number }
): ThumbnailAnalysis {
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (w <= 0 || h <= 0) throw new Error("The image has no pixels.");
  const count = w * h;
  if (pixels.length < count * 4) throw new Error("The pixel data does not match the image size.");

  const lum = new Float32Array(count);
  let sum = 0;
  let satSum = 0;
  let dark = 0;
  let light = 0;
  for (let i = 0; i < count; i += 1) {
    const offset = i * 4;
    const r = clamp(pixels[offset] ?? 0, 0, 255);
    const g = clamp(pixels[offset + 1] ?? 0, 0, 255);
    const b = clamp(pixels[offset + 2] ?? 0, 0, 255);
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lum[i] = y;
    sum += y;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    satSum += max > 0 ? (max - min) / max : 0;
    if (y < 24) dark += 1;
    else if (y > 232) light += 1;
  }
  const mean = sum / count;
  let variance = 0;
  for (let i = 0; i < count; i += 1) {
    const diff = lum[i]! - mean;
    variance += diff * diff;
  }
  const std = Math.sqrt(variance / count);

  let gradient = 0;
  let edges = 0;
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      const here = lum[row + x]!;
      if (x + 1 < w) {
        gradient += Math.abs(lum[row + x + 1]! - here);
        edges += 1;
      }
      if (y + 1 < h) {
        gradient += Math.abs(lum[row + x + w]! - here);
        edges += 1;
      }
    }
  }
  const meanGradient = edges > 0 ? gradient / edges : 0;

  const metrics: ThumbnailMetrics = {
    brightness: Math.round((mean / 255) * 100),
    contrast: clamp(Math.round((std / 64) * 100), 0, 100),
    saturation: Math.round((satSum / count) * 100),
    busyness: clamp(Math.round(meanGradient * 4), 0, 100),
    darkShare: round1((dark / count) * 100),
    lightShare: round1((light / count) * 100),
  };

  const dims = thumbnailDimensionsCheck(original?.width ?? width, original?.height ?? height);

  /* Composition (80 points). */
  let brightnessScore: number;
  if (metrics.brightness >= 35 && metrics.brightness <= 75) brightnessScore = 20;
  else if (metrics.brightness < 35) brightnessScore = (20 * metrics.brightness) / 35;
  else brightnessScore = (20 * (100 - metrics.brightness)) / 25;

  const contrastScore = Math.min(20, (metrics.contrast / 55) * 20);
  const saturationScore = Math.min(15, (metrics.saturation / 35) * 15);
  const busyScore =
    metrics.busyness <= 60 ? 15 : Math.max(0, (15 * (90 - metrics.busyness)) / 30);
  const exposurePenalty =
    Math.max(0, metrics.darkShare - 40) + Math.max(0, metrics.lightShare - 25);
  const exposureScore = clamp(10 - exposurePenalty / 6, 0, 10);

  /* Technical (20 points). */
  const aspectScore = dims.is16by9 ? 10 : Math.abs(dims.width / dims.height - 16 / 9) <= 0.08 ? 5 : 0;
  let resolutionScore = 0;
  if (dims.width >= 1280 && dims.height >= 720) resolutionScore = 10;
  else if (dims.width >= 640 && dims.height >= 360) resolutionScore = 6;
  else if (dims.width >= 320 && dims.height >= 180) resolutionScore = 3;

  const score = clamp(
    Math.round(
      brightnessScore +
        contrastScore +
        saturationScore +
        busyScore +
        exposureScore +
        aspectScore +
        resolutionScore
    ),
    0,
    100
  );

  const tips: string[] = [];
  if (metrics.brightness < 30) tips.push("The image is very dark. Raise the brightness so it stands out in feeds.");
  if (metrics.brightness > 82) tips.push("The image is very bright and may look washed out. Add darker areas for balance.");
  if (metrics.contrast < 30) tips.push("Contrast is low. Separate the subject from the background.");
  if (metrics.saturation < 20) tips.push("Colours are muted. A little more saturation can help the picture pop.");
  if (metrics.busyness > 70) tips.push("The image looks busy. Use fewer details and one clear subject.");
  if (metrics.darkShare > 55) tips.push("More than half of the image is near black. Check it on a small phone screen.");
  if (metrics.lightShare > 45) tips.push("A large part of the image is near white. Add darker shapes so the picture holds together.");
  for (const note of dims.notes) tips.push(note);

  return { dimensions: dims, metrics, score, tips };
}

/* ------------------------------------------------------------------ */
/* 99. SEO Keyword Research Tool                                       */
/* ------------------------------------------------------------------ */

export type KeywordIntent = "informational" | "commercial" | "transactional" | "question";

export const KEYWORD_INTENTS: { value: KeywordIntent; label: string }[] = [
  { value: "informational", label: "Informational" },
  { value: "commercial", label: "Commercial" },
  { value: "transactional", label: "Transactional" },
  { value: "question", label: "Question" },
];

export type KeywordIdea = { keyword: string; intent: KeywordIntent };

export type KeywordFilter = {
  intent?: KeywordIntent | "all";
  include?: string;
  exclude?: string;
  sort?: "intent" | "az" | "shortest";
};

const QUESTION_START = new Set([
  "who",
  "what",
  "when",
  "where",
  "why",
  "how",
  "which",
  "is",
  "are",
  "can",
  "does",
  "do",
  "should",
]);

const TRANSACTIONAL_WORDS = [
  "buy",
  "price",
  "prices",
  "pricing",
  "cost",
  "costs",
  "cheap",
  "cheapest",
  "discount",
  "coupon",
  "deal",
  "deals",
  "sale",
  "for sale",
  "near me",
  "quote",
  "hire",
  "rent",
  "order",
  "book",
  "subscribe",
  "subscription",
];

const COMMERCIAL_WORDS = [
  "best",
  "top",
  "review",
  "reviews",
  "vs",
  "versus",
  "alternative",
  "alternatives",
  "comparison",
  "compare",
  "ranked",
  "worth it",
  "buying guide",
  "brands",
];

const INFORMATIONAL_WORDS = [
  "guide",
  "guides",
  "tips",
  "ideas",
  "tutorial",
  "tutorials",
  "examples",
  "example",
  "checklist",
  "template",
  "templates",
  "explained",
  "meaning",
  "benefits",
  "mistakes",
  "learn",
  "beginners",
];

function hasPhrase(paddedText: string, phrase: string): boolean {
  return paddedText.includes(` ${phrase} `);
}

/** Guesses the search intent from common words and question starters. */
export function detectIntent(keyword: string): KeywordIntent {
  const raw = String(keyword ?? "").toLowerCase().trim();
  if (!raw) return "informational";
  const cleaned = raw.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ");
  if (raw.endsWith("?") || QUESTION_START.has(words[0] ?? "")) return "question";
  const padded = ` ${cleaned} `;
  if (TRANSACTIONAL_WORDS.some((word) => hasPhrase(padded, word))) return "transactional";
  if (COMMERCIAL_WORDS.some((word) => hasPhrase(padded, word))) return "commercial";
  if (INFORMATIONAL_WORDS.some((word) => hasPhrase(padded, word))) return "informational";
  return "informational";
}

function cleanKeyword(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Builds keyword ideas from a seed with common search modifiers. */
export function generateKeywordIdeas(seed: string): KeywordIdea[] {
  const base = cleanKeyword(String(seed ?? "")).slice(0, 60);
  if (!base) return [];
  const patterns: { intent: KeywordIntent; items: string[] }[] = [
    {
      intent: "informational",
      items: [
        `${base} guide`,
        `${base} tips`,
        `${base} ideas`,
        `${base} tutorial`,
        `${base} examples`,
        `${base} checklist`,
        `${base} explained`,
        `${base} for beginners`,
        `${base} mistakes`,
        `${base} benefits`,
        `${base} meaning`,
        `${base} types`,
        `${base} for small business`,
      ],
    },
    {
      intent: "commercial",
      items: [
        `best ${base}`,
        `${base} review`,
        `${base} reviews`,
        `top ${base}`,
        `top 10 ${base}`,
        `${base} alternatives`,
        `${base} comparison`,
        `best ${base} for beginners`,
        `best ${base} for small business`,
        `${base} brands`,
        `${base} buying guide`,
        `${base} worth it`,
      ],
    },
    {
      intent: "transactional",
      items: [
        `buy ${base}`,
        `${base} price`,
        `${base} pricing`,
        `${base} cost`,
        `cheap ${base}`,
        `${base} discount`,
        `${base} coupon`,
        `${base} for sale`,
        `${base} near me`,
        `order ${base} online`,
        `${base} quote`,
        `${base} subscription`,
      ],
    },
    {
      intent: "question",
      items: [
        `how to use ${base}`,
        `how to choose ${base}`,
        `how much does ${base} cost`,
        `how does ${base} work`,
        `what is ${base}`,
        `why ${base}`,
        `is ${base} worth it`,
        `which ${base} is best`,
        `when to buy ${base}`,
        `where to buy ${base}`,
        `who needs ${base}`,
      ],
    },
  ];
  const seen = new Set<string>();
  const out: KeywordIdea[] = [];
  for (const group of patterns) {
    for (const item of group.items) {
      const keyword = cleanKeyword(item);
      if (!keyword || seen.has(keyword)) continue;
      seen.add(keyword);
      out.push({ keyword, intent: group.intent });
      if (out.length >= 120) return out;
    }
  }
  return out;
}

function intentRank(intent: KeywordIntent): number {
  const index = KEYWORD_INTENTS.findIndex((item) => item.value === intent);
  return index === -1 ? 99 : index;
}

/** Applies intent, include, exclude and sort options to a keyword list. */
export function filterKeywords(list: KeywordIdea[], options: KeywordFilter = {}): KeywordIdea[] {
  const intent = options.intent ?? "all";
  const include = cleanKeyword(options.include ?? "");
  const exclude = cleanKeyword(options.exclude ?? "");
  const sort = options.sort ?? "intent";
  const filtered = list.filter((item) => {
    if (intent !== "all" && item.intent !== intent) return false;
    if (include && !item.keyword.includes(include)) return false;
    if (exclude && item.keyword.includes(exclude)) return false;
    return true;
  });
  const copy = [...filtered];
  if (sort === "az") copy.sort((a, b) => a.keyword.localeCompare(b.keyword));
  else if (sort === "shortest")
    copy.sort((a, b) => a.keyword.length - b.keyword.length || a.keyword.localeCompare(b.keyword));
  else
    copy.sort(
      (a, b) =>
        intentRank(a.intent) - intentRank(b.intent) || a.keyword.localeCompare(b.keyword)
    );
  return copy;
}

/** Cleans a pasted list, removes duplicates and labels each keyword with an intent. */
export function organizeKeywords(text: string): KeywordIdea[] {
  const seen = new Set<string>();
  const out: KeywordIdea[] = [];
  for (const rawLine of String(text ?? "").split(/\r?\n|;/)) {
    const line = rawLine
      .trim()
      .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, "")
      .replace(/^["'`]+|["'`]+$/g, "");
    const keyword = cleanKeyword(line).slice(0, 120);
    if (!keyword || seen.has(keyword)) continue;
    seen.add(keyword);
    out.push({ keyword, intent: detectIntent(keyword) });
    if (out.length >= 500) break;
  }
  return out.sort(
    (a, b) => intentRank(a.intent) - intentRank(b.intent) || a.keyword.localeCompare(b.keyword)
  );
}

function csvField(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function wordCount(keyword: string): number {
  const trimmed = keyword.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** CSV with a header row: keyword, intent and word count. */
export function keywordsToCsv(list: KeywordIdea[]): string {
  const rows = ["keyword,intent,words"];
  for (const item of list) {
    rows.push(`${csvField(item.keyword)},${item.intent},${wordCount(item.keyword)}`);
  }
  return rows.join("\n");
}

/* ------------------------------------------------------------------ */
/* 100. Website Speed Analyzer                                         */
/* ------------------------------------------------------------------ */

export type UrlCheck = { ok: true; url: string } | { ok: false; error: string };

function parseIpv4(host: string): number[] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return null;
  const parts = match.slice(1).map(Number);
  return parts.every((part) => part >= 0 && part <= 255) ? parts : null;
}

function isBlockedIpv4(parts: number[]): boolean {
  const [a, b] = parts as [number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isBlockedHost(hostname: string): boolean {
  let host = hostname.toLowerCase().replace(/\.+$/, "");
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".home.arpa")) return true;

  if (host.includes(":")) {
    /* IPv6 literal. Block loopback, unspecified, unique local, link local, multicast and mapped addresses. */
    if (host === "::1" || host === "::" || host === "0:0:0:0:0:0:0:1" || host === "0:0:0:0:0:0:0:0") return true;
    if (host.startsWith("fc") || host.startsWith("fd")) return true;
    if (/^fe[89ab]/.test(host)) return true;
    if (host.startsWith("ff")) return true;
    if (host.startsWith("::ffff:") || host.startsWith("0:0:0:0:0:ffff:")) return true;
    if (host.startsWith("64:ff9b:")) return true;
    return false;
  }

  const ipv4 = parseIpv4(host);
  if (ipv4) return isBlockedIpv4(ipv4);
  if (/^[\d.]+$/.test(host)) return true;
  /* A public host name must have a dot, such as example.com. */
  if (!host.includes(".")) return true;
  return false;
}

/**
 * Accepts only full http or https addresses on public hosts.
 * Local and private hosts are blocked so the speed check cannot be used to probe a network.
 */
export function normalizeHttpUrl(input: string): UrlCheck {
  const raw = String(input ?? "").trim();
  if (!raw) return { ok: false, error: "Enter a website address." };
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return { ok: false, error: "Enter a valid web address, such as https://example.com." };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "Only http and https addresses work here." };
  }
  if (!parsed.hostname) {
    return { ok: false, error: "Enter a valid web address, such as https://example.com." };
  }
  if (isBlockedHost(parsed.hostname)) {
    return { ok: false, error: "This address is local or private. Use a public website address." };
  }
  parsed.hash = "";
  return { ok: true, url: parsed.toString() };
}

export type HtmlAnalysis = {
  title: string;
  viewport: boolean;
  scriptCount: number;
  blockingScriptCount: number;
  styleCount: number;
  imageCount: number;
  iframeCount: number;
  inlineScriptBytes: number;
  inlineStyleBytes: number;
};

const byteLength = (value: string): number => new TextEncoder().encode(value).length;

function countMatches(text: string, pattern: RegExp): number {
  const matches = text.match(pattern);
  return matches ? matches.length : 0;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

/** Reads the HTML source with simple pattern checks. No DOM is needed. */
export function analyzeHtml(html: string): HtmlAnalysis {
  const source = String(html ?? "").replace(/<!--[\s\S]*?-->/g, "");

  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(source);
  const title = titleMatch
    ? decodeEntities(titleMatch[1]!.replace(/\s+/g, " ").trim()).slice(0, 200)
    : "";

  const viewport = /<meta\b[^>]*\bname\s*=\s*["']?viewport\b[^>]*>/i.test(source);

  const allScripts = source.match(/<script\b[^>]*>/gi) ?? [];
  const scriptCount = allScripts.length;

  const headMatch = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(source);
  const head = headMatch ? headMatch[1]! : source.split(/<body\b/i)[0] ?? "";
  let blockingScriptCount = 0;
  for (const tag of head.match(/<script\b[^>]*>/gi) ?? []) {
    if (!/\bsrc\s*=/i.test(tag)) continue;
    if (/\b(?:async|defer)\b/i.test(tag)) continue;
    if (/\btype\s*=\s*["']?module\b/i.test(tag)) continue;
    blockingScriptCount += 1;
  }

  let styleCount = 0;
  for (const tag of source.match(/<link\b[^>]*>/gi) ?? []) {
    if (/\brel\s*=\s*["']?[^"'>]*\bstylesheet\b/i.test(tag)) styleCount += 1;
  }

  const imageCount = countMatches(source, /<img\b/gi);
  const iframeCount = countMatches(source, /<iframe\b/gi);

  let inlineScriptBytes = 0;
  for (const match of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] ?? "";
    if (/\bsrc\s*=/i.test(attrs)) continue;
    inlineScriptBytes += byteLength(match[2] ?? "");
  }

  let inlineStyleBytes = 0;
  for (const match of source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    inlineStyleBytes += byteLength(match[1] ?? "");
  }

  return {
    title,
    viewport,
    scriptCount,
    blockingScriptCount,
    styleCount,
    imageCount,
    iframeCount,
    inlineScriptBytes,
    inlineStyleBytes,
  };
}

export type SpeedReport = {
  url: string;
  finalUrl: string;
  status: number;
  ttfbMs: number;
  totalMs: number;
  bytes: number;
  encoding: string;
  contentType: string;
  cacheControl: string;
  truncated: boolean;
  html: HtmlAnalysis;
};

export type SpeedScore = { score: number; grade: string; tips: string[] };

function hasFreshCache(header: string): boolean {
  if (!header) return false;
  if (/\bno-store\b/i.test(header)) return false;
  if (/\bimmutable\b/i.test(header)) return true;
  const maxAge = /(?:^|[,\s])(?:max-age|s-maxage)\s*=\s*(\d+)/i.exec(header);
  return Boolean(maxAge && Number(maxAge[1]) > 0);
}

/**
 * Scores one HTML request out of 100:
 *   time to first byte 20, total time 20, page size 15, blocking scripts 15,
 *   stylesheets 8, images 4, compression 10, cache header 5, viewport meta 3.
 * An error status (400 and above) caps the score at 35.
 */
export function scoreSpeed(report: SpeedReport): SpeedScore {
  const ttfb = report.ttfbMs;
  const total = report.totalMs;
  const bytes = report.bytes;
  const html = report.html;
  const encoding = (report.encoding || "").toLowerCase();
  const compressed = /gzip|br|deflate|zstd/.test(encoding) && encoding !== "none";
  const cache = hasFreshCache(report.cacheControl || "");
  const tips: string[] = [];

  let ttfbScore: number;
  if (ttfb <= 500) ttfbScore = 20;
  else if (ttfb <= 800) ttfbScore = 16;
  else if (ttfb <= 1500) ttfbScore = 10;
  else if (ttfb <= 3000) ttfbScore = 4;
  else ttfbScore = 0;
  if (ttfb > 800) {
    tips.push(
      "The server took " +
        (ttfb / 1000).toFixed(2) +
        " s to send the first byte. Page caching or a faster host usually helps most."
    );
  }

  let totalScore: number;
  if (total <= 1000) totalScore = 20;
  else if (total <= 2500) totalScore = 15;
  else if (total <= 4000) totalScore = 8;
  else if (total <= 8000) totalScore = 3;
  else totalScore = 0;
  if (total > 2500) {
    tips.push("The HTML page took " + (total / 1000).toFixed(2) + " s to arrive. Reduce server work and page weight.");
  }

  let sizeScore: number;
  if (bytes <= 200 * 1024) sizeScore = 15;
  else if (bytes <= 500 * 1024) sizeScore = 12;
  else if (bytes <= 1024 * 1024) sizeScore = 7;
  else if (bytes <= 2 * 1024 * 1024) sizeScore = 3;
  else sizeScore = 0;
  if (bytes > 500 * 1024) {
    tips.push("The HTML document is " + (bytes / 1024).toFixed(0) + " KB. Move inline code and data into cached files.");
  }

  const blocking = html.blockingScriptCount;
  let blockingScore: number;
  if (blocking === 0) blockingScore = 15;
  else if (blocking === 1) blockingScore = 10;
  else if (blocking === 2) blockingScore = 6;
  else if (blocking === 3) blockingScore = 3;
  else blockingScore = 0;
  if (blocking > 0) {
    tips.push(
      blocking +
        " script" +
        (blocking === 1 ? "" : "s") +
        " in the page head block the first paint. Add defer or async, or move them to the end of the page."
    );
  }

  const styles = html.styleCount;
  let styleScore: number;
  if (styles <= 2) styleScore = 8;
  else if (styles <= 4) styleScore = 5;
  else if (styles <= 6) styleScore = 2;
  else styleScore = 0;
  if (styles > 4) {
    tips.push("The page loads " + styles + " stylesheets. Combine them and remove unused CSS.");
  }

  const images = html.imageCount;
  let imageScore: number;
  if (images <= 10) imageScore = 4;
  else if (images <= 25) imageScore = 2;
  else imageScore = 0;
  if (images > 25) {
    tips.push("The HTML lists " + images + " images. Lazy-load images below the fold.");
  }

  const compressionScore = compressed ? 10 : 0;
  if (!compressed) {
    tips.push("The response was not compressed. Turn on gzip or Brotli compression on the server.");
  }

  const cacheScore = cache ? 5 : 0;
  if (!cache) {
    tips.push("Add a Cache-Control header with a max-age so repeat visits load faster.");
  }

  const viewportScore = html.viewport ? 3 : 0;
  if (!html.viewport) {
    tips.push("Add a viewport meta tag so the page fits mobile screens.");
  }

  let score = ttfbScore + totalScore + sizeScore + blockingScore + styleScore + imageScore + compressionScore + cacheScore + viewportScore;
  if (report.status >= 400) {
    score = Math.min(score, 35);
    tips.unshift("The server answered with HTTP status " + report.status + ". Check that the page loads for visitors.");
  }
  if (report.truncated) {
    tips.push("The page is larger than the 3 MB limit, so only the first part was checked.");
  }
  score = clamp(Math.round(score), 0, 100);

  const grade = score >= 90 ? "Very fast" : score >= 75 ? "Good" : score >= 55 ? "Needs work" : "Slow";
  return { score, grade, tips };
}

/** Hard cap for the HTML body read by the speed check route (3 MB). */
export const MAX_SPEED_BYTES = 3 * 1024 * 1024;

export type TtlCache<T> = {
  get(key: string, now?: number): T | null;
  set(key: string, value: T, now?: number): void;
};

/** Small in-memory cache for server results, with a time limit and an entry cap. */
export function createTtlCache<T>(ttlMs: number, maxEntries: number): TtlCache<T> {
  const entries = new Map<string, { value: T; expiresAt: number }>();
  const ttl = Math.max(1, Math.trunc(ttlMs));
  const max = Math.max(1, Math.trunc(maxEntries));
  return {
    get(key, now = Date.now()) {
      const entry = entries.get(key);
      if (!entry) return null;
      if (entry.expiresAt <= now) {
        entries.delete(key);
        return null;
      }
      return entry.value;
    },
    set(key, value, now = Date.now()) {
      entries.delete(key);
      while (entries.size >= max) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        entries.delete(oldest);
      }
      entries.set(key, { value, expiresAt: now + ttl });
    },
  };
}
