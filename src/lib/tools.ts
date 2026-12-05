export type ToolCategory =
  | "Text"
  | "Developer"
  | "Converters"
  | "Calculators"
  | "Images"
  | "Security"
  | "Generators"
  | "Games"
  | "Marketing";

export type Tool = {
  slug: string;
  name: string;
  description: string;
  about: string;
  category: ToolCategory;
  icon: string;
  keywords: string[];
  popular?: boolean;
};

export const categories: { name: ToolCategory; slug: string; description: string; icon: string }[] = [
  {
    name: "Text",
    slug: "text",
    description: "Count, clean, transform and generate text in a click.",
    icon: "Type",
  },
  {
    name: "Developer",
    slug: "developer",
    description: "Format and convert the data you work with every day.",
    icon: "Braces",
  },
  {
    name: "Converters",
    slug: "converters",
    description: "Colors, timestamps and units, converted instantly.",
    icon: "Repeat",
  },
  {
    name: "Calculators",
    slug: "calculators",
    description: "Quick answers for everyday numbers and health.",
    icon: "Calculator",
  },
  {
    name: "Images",
    slug: "images",
    description: "Compress, resize and convert images without uploading.",
    icon: "Image",
  },
  {
    name: "Security",
    slug: "security",
    description: "Generate strong passwords and check how safe they are.",
    icon: "ShieldCheck",
  },
  {
    name: "Generators",
    slug: "generators",
    description: "QR codes and other useful things, generated instantly.",
    icon: "Wand2",
  },
  {
    name: "Games",
    slug: "games",
    description: "Build and play point-and-click adventures in the browser.",
    icon: "Gamepad2",
  },
  {
    name: "Marketing",
    slug: "marketing",
    description: "Plan campaigns and content with AI specialists, powered by OpenRouter.",
    icon: "Megaphone",
  },
];

export const tools: Tool[] = [
  {
    slug: "word-counter",
    name: "Word & Character Counter",
    description: "Count words, characters, sentences and reading time as you type.",
    about:
      "Paste an article, essay or social post and get an instant word count, character count, sentence count and estimated reading time. Everything stays in your browser.",
    category: "Text",
    icon: "AlignLeft",
    keywords: ["word count", "character count", "reading time", "essay", "seo"],
    popular: true,
  },
  {
    slug: "case-converter",
    name: "Case Converter",
    description: "Switch text between UPPERCASE, lowercase, Title Case and more.",
    about:
      "Convert text to uppercase, lowercase, title case, sentence case, camelCase, snake_case or kebab-case. Perfect for headlines, code and copy edits.",
    category: "Text",
    icon: "CaseSensitive",
    keywords: ["uppercase", "lowercase", "title case", "camelcase", "snake case"],
    popular: true,
  },
  {
    slug: "text-cleaner",
    name: "Text Cleaner",
    description: "Remove line breaks, duplicate spaces and invisible characters.",
    about:
      "Tidy up text copied from PDFs, emails or the web. Strip extra whitespace, line breaks, tabs and non-ASCII characters in one click.",
    category: "Text",
    icon: "Eraser",
    keywords: ["remove line breaks", "whitespace", "clean text", "trim"],
  },
  {
    slug: "slug-generator",
    name: "URL Slug Generator",
    description: "Turn any title into a clean, SEO-friendly URL slug.",
    about:
      "Generate lowercase, hyphenated URL slugs from titles, product names or headlines. Great for blog posts and ecommerce listings.",
    category: "Text",
    icon: "Link",
    keywords: ["slug", "url", "seo", "permalink"],
  },
  {
    slug: "lorem-ipsum",
    name: "Lorem Ipsum Generator",
    description: "Generate placeholder paragraphs, sentences or words.",
    about:
      "Create realistic placeholder copy for mockups and layouts. Choose how many paragraphs, sentences or words you need.",
    category: "Text",
    icon: "Pilcrow",
    keywords: ["placeholder", "dummy text", "filler", "mockup"],
  },
  {
    slug: "text-to-speech",
    name: "Text to Speech",
    description: "Listen to any text read aloud with your browser's voices.",
    about:
      "Hear text read out loud, adjust the speed and choose from the voices installed on your device. Useful for proofreading and accessibility.",
    category: "Text",
    icon: "Volume2",
    keywords: ["read aloud", "speech", "voice", "accessibility"],
  },
  {
    slug: "json-formatter",
    name: "JSON Formatter",
    description: "Format, validate and minify JSON with clear error messages.",
    about:
      "Paste messy JSON and get clean, indented output or a compact minified version. Invalid JSON is reported with the exact position of the problem.",
    category: "Developer",
    icon: "Braces",
    keywords: ["json", "beautify", "minify", "validate", "prettify"],
    popular: true,
  },
  {
    slug: "base64",
    name: "Base64 Encoder / Decoder",
    description: "Encode text or files to Base64 and decode it back.",
    about:
      "Convert plain text or uploaded files to Base64 and back. Unicode-safe encoding for data URLs, APIs and email templates.",
    category: "Developer",
    icon: "Binary",
    keywords: ["base64", "encode", "decode", "data url"],
    popular: true,
  },
  {
    slug: "url-encoder",
    name: "URL Encoder / Decoder",
    description: "Percent-encode query strings and decode URLs safely.",
    about:
      "Encode text for use in URLs, or decode percent-encoded strings. Supports both full component encoding and query-string style encoding.",
    category: "Developer",
    icon: "Link2",
    keywords: ["url encode", "percent encoding", "query string", "decode url"],
  },
  {
    slug: "hash-generator",
    name: "Hash Generator",
    description: "Create SHA-1, SHA-256, SHA-384 and SHA-512 hashes.",
    about:
      "Generate cryptographic hashes from text using your browser's Web Crypto API. Nothing is sent to a server.",
    category: "Developer",
    icon: "Fingerprint",
    keywords: ["sha256", "sha512", "hash", "checksum", "crypto"],
  },
  {
    slug: "uuid-generator",
    name: "UUID Generator",
    description: "Generate cryptographically random UUID v4 identifiers.",
    about:
      "Create one or hundreds of RFC 4122 version 4 UUIDs, with or without hyphens. Ideal for database keys and test fixtures.",
    category: "Developer",
    icon: "Hash",
    keywords: ["uuid", "guid", "id generator", "v4"],
  },
  {
    slug: "csv-json",
    name: "CSV to JSON Converter",
    description: "Convert CSV data into clean JSON and back again.",
    about:
      "Paste CSV with a header row to get an array of JSON objects, or turn JSON into CSV. Handles quoted values and escaped quotes.",
    category: "Developer",
    icon: "Table",
    keywords: ["csv", "json", "convert", "spreadsheet", "export"],
    popular: true,
  },
  {
    slug: "color-converter",
    name: "Color Converter",
    description: "Convert HEX, RGB and HSL with a live color preview.",
    about:
      "Pick a color or paste a code to convert between HEX, RGB and HSL. Copy any format straight into your stylesheet.",
    category: "Converters",
    icon: "Palette",
    keywords: ["hex", "rgb", "hsl", "color picker", "css"],
    popular: true,
  },
  {
    slug: "timestamp-converter",
    name: "Unix Timestamp Converter",
    description: "Convert Unix timestamps to dates and dates to timestamps.",
    about:
      "Translate seconds or milliseconds timestamps into readable dates in your timezone, or turn a date into a Unix timestamp.",
    category: "Converters",
    icon: "Clock",
    keywords: ["unix", "epoch", "timestamp", "date", "time"],
  },
  {
    slug: "unit-converter",
    name: "Unit Converter",
    description: "Convert length, weight, temperature and data sizes.",
    about:
      "A quick converter for the units you meet most often: length, mass, temperature, area, speed and digital storage.",
    category: "Converters",
    icon: "Ruler",
    keywords: ["convert", "metric", "imperial", "celsius", "fahrenheit", "bytes"],
  },
  {
    slug: "percentage-calculator",
    name: "Percentage Calculator",
    description: "Work out percentages, increases and decreases.",
    about:
      "Three everyday percentage calculations in one place: what is X% of Y, what percent of Y is X, and percentage change between two values.",
    category: "Calculators",
    icon: "Percent",
    keywords: ["percent", "percentage change", "increase", "decrease", "discount"],
  },
  {
    slug: "bmi-calculator",
    name: "BMI Calculator",
    description: "Calculate body mass index in metric or imperial units.",
    about:
      "Estimate your body mass index from height and weight, with the standard WHO categories. BMI is a rough screening measure, not a diagnosis.",
    category: "Calculators",
    icon: "HeartPulse",
    keywords: ["bmi", "body mass index", "health", "weight"],
  },
  {
    slug: "image-compressor",
    name: "Image Compressor",
    description: "Shrink JPG, PNG and WebP images right in your browser.",
    about:
      "Reduce image file sizes with a quality slider and optional resizing. Your images never leave your device — compression happens locally with the canvas API.",
    category: "Images",
    icon: "Image",
    keywords: ["compress image", "reduce size", "jpg", "png", "webp"],
    popular: true,
  },
  {
    slug: "image-resizer",
    name: "Image Resizer",
    description: "Resize images to exact pixel dimensions or a percentage.",
    about:
      "Scale images down or up to the exact dimensions you need and download the result instantly. No upload, no watermark.",
    category: "Images",
    icon: "Crop",
    keywords: ["resize image", "scale", "dimensions", "thumbnail"],
  },
  {
    slug: "image-to-base64",
    name: "Image to Base64",
    description: "Turn an image into a Base64 data URL for inline use.",
    about:
      "Convert small images into Base64 data URLs you can paste into CSS or HTML. Handy for icons, email signatures and prototypes.",
    category: "Images",
    icon: "FileImage",
    keywords: ["base64 image", "data uri", "inline image", "css"],
  },
  {
    slug: "password-generator",
    name: "Password Generator",
    description: "Create strong random passwords with length and rules.",
    about:
      "Generate strong passwords using the browser's secure random number generator. Choose length, symbols and character classes, then copy with one click.",
    category: "Security",
    icon: "KeyRound",
    keywords: ["password", "strong password", "random", "security"],
    popular: true,
  },
  {
    slug: "qr-code",
    name: "QR Code Generator",
    description: "Create downloadable QR codes for links and text.",
    about:
      "Turn any URL, text, phone number or Wi-Fi credential into a crisp QR code. Download it as a PNG for print or digital use.",
    category: "Generators",
    icon: "QrCode",
    keywords: ["qr code", "generator", "link", "png"],
    popular: true,
  },
  {
    slug: "adventure-game-studio",
    name: "Adventure Game Studio",
    description: "Build and play point-and-click adventure games — no code, no install.",
    about:
      "Quest Forge is a full point-and-click adventure studio in your browser, inspired by Adventure Game Studio. Paint rooms, draw walkable areas and walk-behind masks, place characters and hotspots, and wire up Look, Interact, Talk and Use-item responses with a visual action builder. Add inventory, dialogue, quests, journals, card games and minigames, then play your game instantly. Three complete adventures ship as templates, and projects autosave locally and export to a single playable HTML file you can share anywhere. Quest Forge remains its own app — this page connects to the studio running from its own project, so changes there appear here without a rebuild or a copy inside this site.",
    category: "Games",
    icon: "Gamepad2",
    keywords: [
      "adventure game",
      "game maker",
      "point and click",
      "ags",
      "no code game",
      "quest",
    ],
  },
  {
    slug: "clickcampaigns",
    name: "ClickCampaigns AI Studio",
    description: "Plan full marketing campaigns, research and books with AI specialists.",
    about:
      "ClickCampaigns is a local campaign studio: twenty marketing specialists plus author, marketer and product profiles plan and produce a complete campaign from one brief. Work through the seven-step wizard — tasks, brand kit, funnel design, details, settings, customize and review — or brief a single specialist, then watch progress stream in and download the deliverables. It also includes keyword research, Pinterest planning, KDP Book Studio for Amazon books, and an Atticus-style Book Builder that exports PDF and EPUB. It runs as its own server on 127.0.0.1:4000, with every AI call going through OpenRouter and deliverables written as plain files; start it and this page connects to it automatically.",
    category: "Marketing",
    icon: "Megaphone",
    keywords: [
      "clickcampaigns",
      "marketing campaign",
      "ai marketing",
      "ollama",
      "funnels",
      "copywriting",
      "book studio",
    ],
  },
];

export function getTool(slug: string): Tool | undefined {
  return tools.find((tool) => tool.slug === slug);
}

export function categorySlug(name: string): string {
  return name.toLowerCase();
}

export function getCategoryBySlug(slug: string) {
  return categories.find((category) => category.slug === slug);
}

export function searchTools(query: string): Tool[] {
  const q = query.trim().toLowerCase();
  if (!q) return tools;

  return tools.filter((tool) => {
    const haystack = [
      tool.name,
      tool.description,
      tool.category,
      ...tool.keywords,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function relatedTools(tool: Tool, limit = 3): Tool[] {
  const sameCategory = tools.filter((item) => item.category === tool.category && item.slug !== tool.slug);
  const others = tools.filter((item) => item.category !== tool.category && item.popular);
  return [...sameCategory, ...others].slice(0, limit);
}

export function popularTools(): Tool[] {
  return tools.filter((tool) => tool.popular);
}
