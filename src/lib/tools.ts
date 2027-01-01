import { WORD_LAB_TOOLS } from "./wordlab/catalog";
import { CARD_TOOLS } from "./cards/catalog";
import { BOARD_TOOLS } from "./boards/catalog";
import { puzzleGroupFor, type PuzzleGroup } from "./puzzleGroups";
import { HABIT_TOOL_SLUGS } from "./habits/tool-slugs";
import type { CardGroup } from "./cardGroups";
import type { BoardGroup } from "./boardGroups";
import type { GameGroup } from "./gameGroups";

export type { PuzzleGroup } from "./puzzleGroups";
export type { CardGroup } from "./cardGroups";
export type { BoardGroup } from "./boardGroups";
export type { GameGroup } from "./gameGroups";

export type ToolCategory =
  | "Text"
  | "Developer"
  | "Converters"
  | "Calculators"
  | "Images"
  | "Video"
  | "Security"
  | "Generators"
  | "Games"
  | "Puzzles"
  | "Cards"
  | "Boards"
  | "Marketing"
  | "Sales"
  | "Planner";

export type ToolStatus = "new" | "updated" | "retired";

export type Tool = {
  slug: string;
  name: string;
  description: string;
  about: string;
  category: ToolCategory;
  icon: string;
  keywords: string[];
  /** Short pill text on the tool page when the tool uses the TryTools server. */
  processingNote?: string;
  /** True when the tool needs a signed-in account before it will run. */
  signInRequired?: boolean;
  /** True when only administrators can open the tool. It stays out of public lists. */
  adminOnly?: boolean;
  /** Shown as a badge on the tool page. A retired tool is hidden from lists. */
  status?: ToolStatus;
  /** Own page address. When set, the tool opens in a new tab instead of a tool page. */
  appUrl?: string;
  /** The grouping used by the Puzzles category page. */
  puzzleGroup?: PuzzleGroup;
  /** The five-collection grouping used by the Cards category page. */
  cardGroup?: CardGroup;
  /** The four-collection grouping used by the Boards category page. */
  boardGroup?: BoardGroup;
  /** The grouping used by the Games category page. */
  gameGroup?: GameGroup;
  /** Small label on a game card, such as "Easy". */
  difficulty?: string;
  /** Small label on a game card, such as "5–15 min". */
  gameLength?: string;
  popular?: boolean;
};

export const categories: { name: ToolCategory; slug: string; description: string; icon: string; image: string }[] = [
  {
    name: "Text",
    slug: "text",
    description: "Count, check, summarize, rewrite, convert, read aloud and generate text in a click.",
    icon: "Type",
    image: "/categories/text.webp",
  },
  {
    name: "Developer",
    slug: "developer",
    description: "Format, minify, encode, hash and convert code and data, pick web colors, build meta tags, robots.txt and sitemaps, and analyze website speed.",
    icon: "Braces",
    image: "/categories/developer.webp",
  },
  {
    name: "Converters",
    slug: "converters",
    description: "Colors, timestamps, units, currencies, recipes, image formats, PDFs, PDF tables to spreadsheets, product spreadsheets and file names, converted instantly.",
    icon: "Repeat",
    image: "/categories/converters.webp",
  },
  {
    name: "Calculators",
    slug: "calculators",
    description: "Quick answers for everyday numbers, dates, time, discounts, tips, loans, interest, tax, pay, budgets, wedding budgets, debt, break-even, rent, subscriptions, pricing, shipping, fees, stock, paint, flooring, tile, concrete, mulch, moving, renovation and eating-habit checks.",
    icon: "Calculator",
    image: "/categories/calculators.webp",
  },
  {
    name: "Images",
    slug: "images",
    description: "Resize, compress, convert and restyle images, remove backgrounds and build profile pictures, all without uploading.",
    icon: "Image",
    image: "/categories/images.webp",
  },
  {
    name: "Video",
    slug: "video",
    description:
      "Plan, record and edit videos in your browser: storyboard, teleprompter, camera and screen recorder, captions and a multitrack timeline. No uploads.",
    icon: "Clapperboard",
    image: "/categories/video.webp",
  },
  {
    name: "Security",
    slug: "security",
    description: "Generate strong passwords, check how safe they are, and keep logins in an encrypted vault.",
    icon: "ShieldCheck",
    image: "/categories/security.webp",
  },
  {
    name: "Generators",
    slug: "generators",
    description: "QR codes, barcodes, SKUs, logos, favicons, social graphics, color palettes, business names, slogans, PDFs, invoices, slides, posters, worksheets, checklists, resumes, business plans, QR menus, random picks, numbers, names, dice, lottery lines, quizzes, would-you-rather questions and printable eating-habit resources.",
    icon: "Wand2",
    image: "/categories/generators.webp",
  },
  {
    name: "Games",
    slug: "games",
    description: "Card games, chess, board games, a daily word round and a studio for building your own adventure.",
    icon: "Gamepad2",
    image: "/categories/games.webp",
  },
  {
    name: "Puzzles",
    slug: "puzzles",
    description:
      "Printable word, number, logic, visual, brain-teaser, mystery and adventure puzzle makers, with answer keys and book builders.",
    icon: "Puzzle",
    image: "/categories/puzzles.webp",
  },
  {
    name: "Cards",
    slug: "cards",
    description: "Printable trading and playing cards, oracle and affirmation cards, study cards, party cards, recipe cards, wedding invitations, place cards, table numbers and welcome signs.",
    icon: "Shapes",
    image: "/categories/cards.webp",
  },
  {
    name: "Boards",
    slug: "boards",
    description: "Printable bingo, classic, race, adventure, strategy, trivia and habit tracker boards.",
    icon: "LayoutGrid",
    image: "/categories/boards.webp",
  },
  {
    name: "Marketing",
    slug: "marketing",
    description: "Plan a year of social posts, plan AI campaigns and books, research YouTube with live data, analyze thumbnails, find keyword ideas, build website chatbots, and write product listings and descriptions.",
    icon: "Megaphone",
    image: "/categories/marketing.webp",
  },
  {
    name: "Sales",
    slug: "sales",
    description:
      "Find your selling style, plan a five-stage customer conversation, rehearse objections, review a meeting and map a customer's goals — free and private in your browser.",
    icon: "Handshake",
    image: "/categories/sales.webp",
  },
  {
    name: "Planner",
    slug: "planner",
    description:
      "See your day in one productivity dashboard, then set goals, sort tasks in a priority matrix, block your week, track time and audit where the week went. Also includes to-do lists, daily plans, habit trackers, meeting agendas, timelines, a focus timer, room layouts, garden beds, eating habits, a wedding workspace, moon ritual, sabbat calendar, grimoire, herb and incense notebook, tarot reflection journal, ritual builder and altar supply inventory. Run a small business with The Entrepreneur OS: brand brief, AI prompts, templates, a 30-day plan and a PDF workbook.",
    icon: "HeartPulse",
    image: "/categories/planner.webp",
  },
];

const catalogTools: Tool[] = [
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
    slug: "images-to-pdf",
    name: "Images to PDF",
    description: "Join JPG and PNG images into one PDF. Reorder the pages and pick the page size.",
    about:
      "Turn a set of photos, scans or screenshots into one PDF. Add JPG or PNG files, drag them or use the arrow buttons to set the page order, then pick A4 or Letter in portrait or landscape, or make each page match its image. Set a margin if you want a white edge. Each picture is centred on its page and keeps its shape. The images stay on your device — the PDF is built in your browser and nothing is uploaded.",
    category: "Converters",
    icon: "FileImage",
    keywords: [
      "images to pdf",
      "jpg to pdf",
      "png to pdf",
      "combine images",
      "photos to pdf",
      "merge images",
      "convert images",
    ],
    status: "new",
  },
  {
    slug: "html-to-exe",
    name: "HTML to EXE",
    description:
      "Turn a folder with index.html, CSS and images into a downloadable Windows app (EXE).",
    about:
      "Turn a website folder into a Windows app in your browser. Add the folder that holds index.html, your CSS, JavaScript, images, fonts and other files, or add a .zip file, a single .html page, or the built-in sample site. The tool checks the folder for missing local files, links to the internet and large files before you build. Give the app a name, pick an icon or keep the site favicon, set the window size, start full screen, block right-click and F12, and add Start menu or desktop shortcuts. Press Build EXE. The file packs your files with a small launcher that shows index.html in its own clean window, with no address bar or tabs. The app keeps the same local address and its saved data between launches, and a secret link guards its local files from other programs. It runs offline on Windows 10 and 11 and uses the Microsoft Edge or Google Chrome already on the computer. Your files are packed on your device and are never uploaded. The EXE shows the app name and version in File properties, and can be reset with the --reset option to remove its app folder and saved data. The EXE is not code-signed with a trusted certificate, so Windows may show a SmartScreen note the first time it runs; choose More info and Run anyway if you trust the file. A certificate you make yourself does not remove that warning. Only a paid certificate from a trusted certificate authority can.",
    category: "Converters",
    icon: "Boxes",
    status: "new",
    keywords: [
      "html to exe",
      "website to exe",
      "folder to exe",
      "html to app",
      "web app to desktop app",
      "website to windows app",
      "zip to exe",
      "html to desktop app",
      "convert html",
      "exe maker",
    ],
  },
  {
    slug: "pdf-to-images",
    name: "PDF to Images",
    description: "Save each page of a PDF as a PNG or JPG image. Pick the resolution and download pages one by one or as a ZIP.",
    about:
      "Turn the pages of a PDF into pictures. Open a PDF, pick PNG or JPG, choose 72, 150 or 300 dpi, then convert. Every page becomes its own image with a clear file name, and you can download the pages one at a time or all together in a ZIP file. PNG keeps text and drawings sharp; JPG makes smaller files. The PDF and the images stay on your device — every page is drawn in your browser and nothing is uploaded.",
    category: "Converters",
    icon: "FileImage",
    keywords: [
      "pdf to image",
      "pdf to png",
      "pdf to jpg",
      "pdf to jpeg",
      "convert pdf pages",
      "pdf page image",
      "export pdf as image",
    ],
    status: "new",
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
    slug: "place-card-maker",
    name: "Place Card, Table Number & Welcome Sign Maker",
    description: "Make print-ready tented place cards, escort cards, table numbers and welcome signs as PDFs.",
    about:
      "Make the printed pieces that guide guests through the day. Add one guest on each line, with an optional table after a vertical bar, and get a print-ready PDF of folded tented place cards that show the name on both sides, or flat escort cards laid out several to a sheet. Make folded table number tents from any range of numbers. Make a welcome sign in 18 × 24, 24 × 36, 16 × 20, A2, A1 or Letter, with a heading, the couple's names, the date and extra details. Every piece has a live preview, cut guides, a dashed fold line on tents, serif or sans type, an accent colour, an ink colour and a choice of frame. The PDF prints at true size on Letter or A4 paper, or the sign at its full size. Everything runs in your browser and nothing is uploaded.",
    category: "Cards",
    cardGroup: "Weddings & Events",
    icon: "Ticket",
    keywords: [
      "wedding place cards",
      "place card maker",
      "escort cards",
      "table number maker",
      "tented place cards",
      "welcome sign maker",
      "wedding signs",
      "printable place cards",
    ],
    status: "new",
  },
  {
    slug: "wedding-budget-calculator",
    name: "Wedding Budget Calculator",
    description: "Estimate wedding costs by guest count and category, with a realistic breakdown and total.",
    about:
      "Plan what a wedding costs before you book anything. Add your guest count and pick a style — simple and small, classic or luxury — and the calculator builds a realistic breakdown for venue, catering, photography, florals, music, rings and more, using typical US costs per guest and per booking. Edit any category to match a real quote, add a buffer for hidden fees, and see the total, the cost per guest and each category's share of the bill. Copy a short summary, or open the AURA Wedding Planner budget page to track real estimates, payments and vendors. Everything runs in your browser and nothing is uploaded.",
    category: "Calculators",
    icon: "Wallet",
    keywords: [
      "wedding budget calculator",
      "wedding cost calculator",
      "wedding expenses",
      "cost per guest",
      "wedding budget breakdown",
      "reception cost",
      "wedding planner budget",
    ],
    status: "new",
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
    slug: "merge-split-pdf",
    name: "Merge and Split PDF",
    description: "Join several PDF files into one, or pull out the pages you choose into a new PDF.",
    about:
      "Join PDF files in the order you pick, or take the pages you need from one PDF. To join, add your files, drag them or use the arrow buttons to set the order, then save them as one PDF. To split, open a PDF, tick its pages or type a range like 1-3, 5, and save those pages as a new PDF. Files stay on your device — every page is copied in your browser and nothing is uploaded.",
    category: "Generators",
    icon: "Merge",
    keywords: [
      "merge pdf",
      "join pdf",
      "combine pdf",
      "split pdf",
      "extract pdf pages",
      "delete pdf pages",
      "reorder pdf",
      "pdf merger",
    ],
    status: "new",
  },
  {
    slug: "invoice-generator",
    name: "Invoice Generator",
    description: "Fill in your items, tax and logo, then download a clean PDF invoice.",
    about:
      "Make a clean invoice in your browser. Add your business name, logo, email and address, then the client and the invoice number, issue date and due date. List each item with a quantity and unit price; the subtotal, tax and total work out on their own. Pick a currency, set the tax label and rate, add a short note, then download the invoice as a ready-to-send PDF. The PDF is built on your device and nothing is uploaded.",
    category: "Generators",
    icon: "ReceiptText",
    keywords: [
      "invoice generator",
      "invoice maker",
      "free invoice",
      "pdf invoice",
      "bill generator",
      "invoice template",
      "small business invoice",
    ],
    status: "new",
  },
  {
    slug: "habit-quiz",
    name: "Bad Eating Habits Quiz",
    description: "Answer 15 quick questions and see which eating habits to change first.",
    about:
      "Take a short quiz about everyday eating habits: sweet drinks, meal timing, snacking, late-night eating and more. Each answer adds to a simple score. At the end you get a clear result, the habit groups that need the most attention, and the three habits to change first with one easy fix for each. Everything runs in your browser and nothing is uploaded. General information only, not medical advice.",
    category: "Calculators",
    icon: "Search",
    keywords: [
      "bad eating habits quiz",
      "eating habits test",
      "food habits quiz",
      "unhealthy eating quiz",
      "diet habit check",
      "eating habits self assessment",
    ],
    status: "new",
  },
  {
    slug: "habit-breaker",
    name: "21-Day Habit Breaker",
    description: "Pick one bad eating habit and tick off 21 days to break it.",
    about:
      "Choose one eating habit from the shared list and get a simple 21-day plan. See why the habit happens, the fix and three quick swaps, then tick each day you kept to your plan. The grid shows your progress and your streak. Save the plan to your free account or download a 21-day calendar PDF so you can tick it by hand.",
    category: "Planner",
    icon: "CalendarDays",
    keywords: [
      "21 day habit breaker",
      "break bad eating habits",
      "habit tracker 21 days",
      "quit sugar 21 days",
      "eating habit plan",
      "habit calendar",
    ],
    status: "new",
  },
  {
    slug: "habit-swaps",
    name: "Habit Swap Finder",
    description: "Find a better swap for a bad eating habit and build a simple swap plan.",
    about:
      "Search the shared list of bad eating habits or browse by group. Each habit shows why it is a problem, one practical fix and three easy swaps. Then pick a habit, pick the swap you like and make a one-line swap plan you can copy or download as a PDF. Small swaps are easier to keep than big rules.",
    category: "Planner",
    icon: "Repeat",
    keywords: [
      "habit swap",
      "food swap finder",
      "healthier swaps",
      "swap sugary drinks",
      "eating habit swaps",
      "food alternatives",
    ],
    status: "new",
  },
  {
    slug: "bad-eating-habits-list",
    name: "List of Bad Eating Habits",
    description: "See the full list of bad eating habits with why each one matters and how to fix it.",
    about:
      "Browse a list of more than 35 bad eating habits, sorted by group: drinks, meals, snacks, late night, mindless eating, work and study, family, pregnancy and sport. Each habit has a short reason, a simple fix and three quick swaps. Search the list, switch between cards and a table, copy the text or download a clean PDF for yourself or your class. General information only, not medical advice.",
    category: "Generators",
    icon: "ListOrdered",
    keywords: [
      "list of bad eating habits",
      "unhealthy eating habits list",
      "bad food habits",
      "eating habits list pdf",
      "food habits examples",
      "bad diet habits",
    ],
    status: "new",
  },
  {
    slug: "habit-sorter",
    name: "Good or Bad? Habit Sorter",
    description: "Sort eating habits into good and bad, or print a ready-made worksheet.",
    about:
      "Practise telling good eating habits from bad ones. In sorting mode, read each habit and pick Good habit or Bad habit, and get a short reason for every answer. In worksheet mode, make a printable sheet with a mix of good and bad habits for students and a matching answer key page.",
    category: "Generators",
    icon: "Shuffle",
    keywords: [
      "good and bad habits worksheet",
      "healthy eating sorting activity",
      "eating habits game",
      "food habits worksheet",
      "healthy unhealthy food habits",
      "classroom eating activity",
    ],
    status: "new",
  },
  {
    slug: "habit-poster",
    name: "Eating Habits Poster Maker",
    description: "Make a printable poster of bad eating habits, fixes and swaps.",
    about:
      "Choose the habits to show, add a title and subtitle, pick a colour theme and a page size, then create a clean poster as a PDF. Show the fix, the swaps or both. Use it at home, in a classroom or in a waiting room. The poster prints on A4 or Letter, portrait or landscape.",
    category: "Generators",
    icon: "LayoutGrid",
    keywords: [
      "eating habits poster",
      "bad habits poster",
      "healthy eating poster maker",
      "classroom poster",
      "printable food poster",
      "habit swap poster",
    ],
    status: "new",
  },
  {
    slug: "habit-tracker",
    name: "Weekly Eating Habits Tracker",
    description: "Tick off the days you kept away from your eating habits.",
    about:
      "Pick the bad eating habits you want to watch, then tick each day of the week you kept away from each one. The table shows your total for every habit and every day, so you can see patterns at a glance. Save the week to your free account or download a printable PDF table for the fridge.",
    category: "Planner",
    icon: "NotebookPen",
    keywords: [
      "weekly eating habits tracker",
      "food habit tracker",
      "weekly habit chart",
      "eating habits log",
      "habit tracker printable",
      "daily eating tracker",
    ],
    status: "new",
  },
  {
    slug: "hunger-check",
    name: "Habit or Hunger? Check-in",
    description: "Answer five quick questions to tell real hunger from a habit or a craving.",
    about:
      "Before you eat, answer five short questions about when you last ate, how your stomach feels and what is going on in your head. The check-in gives a simple verdict: likely hunger, likely habit or emotion, maybe thirst, or hard to tell. Each result comes with a few next steps. Save check-ins to see your recent pattern. General information only, not medical advice.",
    category: "Planner",
    icon: "Clock",
    keywords: [
      "hunger vs habit",
      "am I hungry or bored",
      "emotional eating check",
      "hunger check in",
      "mindful eating",
      "craving vs hunger",
    ],
    status: "new",
  },
  {
    slug: "habit-cost-calculator",
    name: "Habit Cost Calculator",
    description: "See what a daily eating habit costs you each week, month and year.",
    about:
      "Pick a habit such as sugary drinks, takeout or coffee on the go, then enter the price and how many times a week you buy it. The calculator shows the cost per week, month, year, and after 5 and 10 years. Pick your currency and copy a short summary. A simple way to see how small daily buys add up.",
    category: "Calculators",
    icon: "Calculator",
    keywords: [
      "habit cost calculator",
      "cost of bad habits",
      "daily spend calculator",
      "coffee cost per year",
      "snack spending calculator",
      "yearly cost of habit",
    ],
    status: "new",
  },
  {
    slug: "habit-symptom-checker",
    name: "Can Bad Habits Cause…? Checker",
    description: "Pick a symptom and see which everyday eating habits may play a part.",
    about:
      "Choose a common symptom such as tiredness, heartburn, bloating, poor sleep or headaches. The checker lists the eating habits from the shared list that can play a part in it, with a short reason and a practical fix for each. This is general information only, not a medical diagnosis. See a doctor if a symptom is new, strong or lasts.",
    category: "Calculators",
    icon: "HeartPulse",
    keywords: [
      "bad eating habits symptoms",
      "can bad habits cause",
      "habit symptom checker",
      "eating habits and tiredness",
      "heartburn habits",
      "bloating food habits",
    ],
    status: "new",
  },
  {
    slug: "habit-risk-snapshot",
    name: "Health Risk Snapshot",
    description: "Tick the eating habits you have and get a clear snapshot of where to start.",
    about:
      "Tick the eating habits from the shared list that you recognise in yourself. The snapshot groups them by area, gives a simple level from low to high for each area, and picks three first steps that match your answers. It is a prompt for reflection, not a diagnosis or medical advice. Talk to a doctor or dietitian for advice about your own health.",
    category: "Calculators",
    icon: "ShieldCheck",
    keywords: [
      "eating habits check",
      "health risk snapshot",
      "food habits assessment",
      "bad habits self check",
      "eating habits score",
      "health habit review",
    ],
    status: "new",
  },
  {
    slug: "kids-eating-habits",
    name: "Kids' Eating Habits Checklist",
    description: "A simple checklist for parents to spot eating habits to watch by age group.",
    about:
      "Pick your child's age group, then tick the eating habits you often see, such as filling up on juice, forcing the plate, sweets as rewards or skipping breakfast. You get a short, practical tip for each one and a clear reminder to talk to a pediatrician if you are worried. For parents and carers, not a diagnosis or medical advice.",
    category: "Planner",
    icon: "Users",
    keywords: [
      "kids eating habits checklist",
      "child eating habits",
      "picky eater checklist",
      "healthy eating for kids",
      "toddler eating habits",
      "children food habits",
    ],
    status: "new",
  },
  {
    slug: "pregnancy-eating-habits",
    name: "Pregnancy Eating Habits Checker",
    description: "Check your pregnancy eating habits and get gentle tips for each one.",
    about:
      "Tick the eating habits that sound like your week, such as skipping meals, strong sugar cravings, too much coffee or eating for two. The checker gives a short tip for each one and a reminder about the extra food pregnancy really needs. General information only, not medical advice. Always talk to your midwife or doctor about your own diet.",
    category: "Planner",
    icon: "Leaf",
    keywords: [
      "pregnancy eating habits",
      "pregnancy food checklist",
      "eating for two",
      "pregnancy nutrition check",
      "pregnancy cravings tips",
      "what to eat while pregnant",
    ],
    status: "new",
  },
  {
    slug: "habit-presentation",
    name: "Habit Presentation Starter",
    description: "Create a ready-to-edit slide deck about bad eating habits in one click.",
    about:
      "Build a PowerPoint presentation about bad eating habits in your browser. Add a title and subtitle, pick a theme and choose the habits to include. Each habit gets a slide with the reason, the fix and three swaps, and the deck ends with a next-step slide. Download the .pptx file and edit it in PowerPoint, Google Slides or Keynote. General information only, not medical advice.",
    category: "Generators",
    icon: "Rows3",
    keywords: [
      "eating habits presentation",
      "bad habits powerpoint",
      "food habits slides",
      "health presentation starter",
      "classroom presentation",
      "pptx eating habits",
    ],
    status: "new",
  },
  {
    slug: "athletes-eating-habits",
    name: "Athletes' Eating Habits Check",
    description: "Check how you eat around training and get a simple fuelling plan.",
    about:
      "Answer a few questions about your training days, goal and session time, then tick the habits that sound like you: training empty, missing food after a session, sports drinks at rest and more. You get a short fuelling plan with fixes and snack ideas for before and after training. General information only, not medical advice.",
    category: "Planner",
    icon: "Compass",
    keywords: [
      "athletes eating habits",
      "sports nutrition check",
      "fuelling before training",
      "post workout food",
      "athlete diet checklist",
      "training nutrition tips",
    ],
    status: "new",
  },
  {
    slug: "word-search-maker",
    puzzleGroup: puzzleGroupFor("word-search-maker"),
    name: "Word Search Maker",
    description: "Build printable word search puzzles, answer keys and puzzle books.",
    about:
      "Design a word search at any grid size, in any of eight print sizes from 5×6 to A4. Place words across, down, diagonally and backwards, then download a print-ready PDF with a solution page where every answer is circled or highlighted in colour. Save word lists, keep finished puzzles in your library, and assemble multi-page puzzle books with covers, title pages, a table of contents, decorative colouring pages, background art and watermarks. Everything is generated in your browser — nothing is uploaded.",
    category: "Puzzles",
    icon: "Puzzle",
    keywords: [
      "word search",
      "wordsearch maker",
      "puzzle generator",
      "printable puzzle",
      "answer key",
      "puzzle book",
      "kdp interior",
      "word list",
    ],
    popular: true,
  },
  {
    slug: "maze-maker",
    puzzleGroup: puzzleGroupFor("maze-maker"),
    name: "Maze Maker",
    description:
      "Build a printable maze in five styles, cut one from your own picture, plan a KDP-style maze book with an answer key, or build a print-ready KDP cover.",
    about:
      "Make a maze in your browser. Choose a square, round, hex, pipe or shape maze, then set the difficulty from Baby to Extreme. Square mazes have three wall layers. The grid is square or diamond. The material is solid, brick, stone, wood, hedge, fur, scales, candy, metal, water, ice, sand, chocolate, cookie or honeycomb. The style is solid, bold, hand drawn, dashed, ghost, hollow, comic, 3D raised, pixel, neon, watercolour, gold foil, blueprint or chalkboard. Pick any wall colour, and set the wall and the border thickness on their own. Upload a picture to make a photo maze: the picture stays on the page and the maze is cut from its subject, with white, cream or dark walls over it. A shape maze fills a silhouette: pick one of 18 outlines, or upload your own dark shape on a light background. Every cell sits inside the outline, and the mazes keep one route from the top edge to the bottom edge. Each maze is carved with one guaranteed route from S to E, and the start and finish marks show the way. A seed keeps a maze you like, and New maze or Surprise me gives you another layout. Use it for a class sheet, a party game or a page in a puzzle book. Download a print-ready PDF on Letter, A4, 8.5 x 8.5, 8 x 10 or 6 x 9 paper, with an optional answer key page. Or save a 300 DPI PNG for a listing picture or a thumbnail. The book builder plans a whole interior: choose 8 to 30 mazes, a starting and ending level, the styles to mix and a trim size, and it prints a title page, a blank left page before each maze and the answers at the back. The book PDF is ready to upload to KDP or Etsy. The Cover studio builds one KDP cover file: back, spine and front, sized from the trim and the page count, with the title, the author and the blurb. Everything runs in your browser.",
    category: "Puzzles",
    icon: "Shapes",
    keywords: [
      "maze maker",
      "maze generator",
      "printable maze",
      "maze puzzle",
      "circular maze",
      "round maze",
      "hex maze",
      "pipe maze",
      "shape maze",
      "maze from a picture",
      "maze book",
      "kdp maze book",
      "book cover",
      "kdp cover",
      "photo maze",
      "picture maze",
      "diamond maze",
      "brick maze",
      "hand drawn maze",
      "neon maze",
      "maze wall styles",
      "answer key",
      "pdf maze",
      "kids maze",
      "puzzle book",
    ],
  },
  {
    slug: "crossword-maker",
    puzzleGroup: puzzleGroupFor("crossword-maker"),
    name: "Crossword Maker",
    description: "Build printable crossword puzzles, answer keys and puzzle books.",
    about:
      "Turn a list of words and clues into a proper interlocking crossword, in any of eight print sizes from 5×6 to A4. Every answer gets an Across or Down number, clues sit under the grid, and a matching answer key comes with it. Save word and clue lists, keep finished crosswords in your library, and assemble multi-page puzzle books with covers, title pages, a table of contents, decorative colouring pages, background art and watermarks. Everything is generated in your browser — nothing is uploaded.",
    category: "Puzzles",
    icon: "Grid3x3",
    keywords: [
      "crossword",
      "crossword maker",
      "crossword puzzle generator",
      "printable crossword",
      "crossword book",
      "answer key",
      "puzzle book",
      "kdp interior",
    ],
    popular: true,
  },
  {
    slug: "double-puzzle-maker",
    puzzleGroup: puzzleGroupFor("double-puzzle-maker"),
    name: "Double Puzzle Maker",
    description: "Turn words into double puzzles where circled letters spell a secret phrase.",
    about:
      "Scramble each word in your list, then let one circled letter per word fill a numbered blank in the final phrase. Solvers unscramble the words to reveal the secret answer, and a matching solution page shows every word and the completed phrase. Print in any of eight page sizes from 5×6 to A4 with clue hints, save word lists and puzzles, and assemble puzzle books with covers, title pages, contents, decorative pages, background art and watermarks. Everything is generated in your browser — nothing is uploaded.",
    category: "Puzzles",
    icon: "Shapes",
    keywords: [
      "double puzzle",
      "double puzzle maker",
      "scrambled words",
      "word scramble",
      "secret phrase",
      "printable puzzle",
      "answer key",
      "puzzle book",
      "kdp interior",
    ],
    popular: true,
  },
  {
    slug: "fallen-phrase-maker",
    puzzleGroup: puzzleGroupFor("fallen-phrase-maker"),
    name: "Fallen Phrase Maker",
    description: "Drop the letters into the grid to rebuild a hidden phrase.",
    about:
      "Type any phrase and its letters fall straight down into columns under the board. The billboard prints as empty squares — with the spaces between words as black squares, and the punctuation already in place — and every column's fallen letters wait in a pile beneath it — solvers put each letter back in the right row of its own column to rebuild the phrase. Lines wrap only between words, so a word is never cut across two rows. Add a few pre-filled hint letters to ease beginners in, choose how many columns the board has, and print a solution page with the completed grid. Eight page sizes from 5×6 to A4 come with borders, palettes, fonts, header art, watermarks and background images. Save phrase lists, keep puzzles in your library, and assemble puzzle books with covers, contents and decorative pages. Everything is generated in your browser — nothing is uploaded.",
    category: "Puzzles",
    icon: "ArrowDownToLine",
    keywords: [
      "fallen phrase",
      "fallen phrases",
      "fallen phrase maker",
      "letter drop puzzle",
      "hidden phrase",
      "rebuild the phrase",
      "printable puzzle",
      "answer key",
      "puzzle book",
    ],
    popular: true,
  },
  {
    slug: "math-squares-maker",
    puzzleGroup: puzzleGroupFor("math-squares-maker"),
    name: "Math Squares Maker",
    description: "Build printable math square puzzles where every row and column is an equation.",
    about:
      "Each row and column is an equation read from left to right, and its total is printed at the end of the line. Choose a size from 3×3 to 10×10, a number range (digits 1–9 by default), which operators to use — addition, subtraction, multiplication and division, with addition always available as a fallback — and how many squares are pre-filled as clues. Eight page sizes from 5×6 to A4 come with borders, palettes, fonts, header art, watermarks and background images, and the download includes an answer key. Save number sets and puzzles, and assemble puzzle books with covers, contents, decorative pages and linked puzzle and solution pages. Everything is generated in your browser — nothing is uploaded.",
    category: "Puzzles",
    icon: "Grid2x2",
    keywords: [
      "math squares",
      "math square puzzle",
      "math puzzle maker",
      "number puzzle",
      "addition squares",
      "arithmetic worksheet",
      "printable math puzzle",
      "answer key",
      "puzzle book",
    ],
  },
  {
    slug: "letter-tiles-maker",
    puzzleGroup: puzzleGroupFor("letter-tiles-maker"),
    name: "Letter Tiles Maker",
    description: "Cut any message into letter tiles, scramble them and print a reorder-the-tiles puzzle.",
    about:
      "Your message is cut into tiles of two, three or four characters and shuffled, and solvers rearrange the tiles to rebuild it — every tile stays whole, so the letters inside one are always in the right order. Optional blank tiles below the puzzle give students somewhere to write the finished message, and a matching solution page prints the tiles in order with the completed phrase. Eight page sizes from 5×6 to A4 come with borders, palettes, fonts, header art, watermarks and background images. Save phrase lists, keep puzzles in your library, and assemble puzzle books with covers, contents, decorative pages and linked puzzle and solution pages. Everything is generated in your browser — nothing is uploaded.",
    category: "Puzzles",
    icon: "Blocks",
    keywords: [
      "letter tiles",
      "letter tile puzzle",
      "scrambled message",
      "sentence scramble",
      "tile puzzle maker",
      "word tiles",
      "printable puzzle",
      "answer key",
      "puzzle book",
    ],
  },
  {
    slug: "cryptogram-maker",
    puzzleGroup: puzzleGroupFor("cryptogram-maker"),
    name: "Cryptogram Maker",
    description: "Turn any message into a cryptogram with number or letter substitutions and an answer key.",
    about:
      "Each letter of the message is replaced by a number or a different letter, and solvers write the decoded message under each symbol. A few letters can be given away to give the solver a head start, and a matching solution page prints the message and the full substitution key. Eight page sizes from 5×6 to A4 come with borders, palettes, fonts, header art, watermarks and background images. Save message lists, keep puzzles in your library, and assemble puzzle books with covers, contents, decorative pages and linked puzzle and solution pages. Everything is generated in your browser — nothing is uploaded.",
    category: "Puzzles",
    icon: "KeyRound",
    keywords: [
      "cryptogram",
      "cryptogram puzzle",
      "cipher puzzle",
      "secret code",
      "decode the message",
      "substitution cipher",
      "number code",
      "printable puzzle",
      "answer key",
      "puzzle book",
    ],
  },
  {
    slug: "number-blocks-maker",
    puzzleGroup: puzzleGroupFor("number-blocks-maker"),
    name: "Number Blocks Maker",
    description: "Build number-block grids where every row and column adds up to its printed total.",
    about:
      "Choose a grid from 3×3 to 10×10 and a number range, and every cell is filled with a number from that range. A few cells are shown to start and the rest stay blank, while the totals to the right of each row and below each column let solvers work out the missing numbers. Eight page sizes from 5×6 to A4 come with borders, palettes, fonts, header art, watermarks and background images. Print a PDF with a solution page, keep puzzles in your library, and assemble puzzle books with covers, contents, decorative pages and linked puzzle and solution pages. Everything is generated in your browser — nothing is uploaded.",
    category: "Puzzles",
    icon: "Grid3x3",
    keywords: [
      "number blocks",
      "number grid",
      "number puzzle",
      "row sums",
      "column sums",
      "addition puzzle",
      "missing numbers",
      "printable math puzzle",
      "answer key",
      "puzzle book",
    ],
  },
  {
    slug: "mass-deduction-book-maker",
    puzzleGroup: puzzleGroupFor("mass-deduction-book-maker"),
    name: "Mass Elimination Mystery Book Maker",
    description: "Build one themed puzzle book with a long first-name register, page-and-chapter clues and one verified answer.",
    about:
      "Create a printable mass-elimination puzzle book for romance, science fiction, fantasy, horror, kids, history, food, fitness, corporate and wasteland themes. Sixteen audience presets set the length, difficulty, fonts and page headings, and the theme swaps the words around the puzzles, such as singles, crew members or guests. Books can run up to 400 register pages. The register is a dense continuous run of first names across virtual pages and chapters, with page numbers and facing-page relationships built into the puzzle. The generator writes a book-specific set of 8 to 40 questions using name characteristics, page details, proximity, chapter references and external knowledge, then validates that every question is true for the answer and that exactly one name survives. Export a print-ready interior with the complete register, a full wrap cover, a cover PNG, a slide deck, a separate answer key, a rule-out audit and an Amazon listing kit. A new seed produces a new register, answer and question set.",
    category: "Puzzles",
    icon: "Users",
    keywords: [
      "mass elimination mystery",
      "cross off names",
      "name register puzzle",
      "page clue puzzle",
      "whodunit book",
      "murder mystery book",
      "elimination puzzle",
      "puzzle book generator",
      "answer key",
      "kdp interior",
    ],
  },
  {
    slug: "worksheet-builder",
    name: "Worksheet Builder",
    description: "Design a printable worksheet page with text, images, boxes and lines, then download it as a PDF.",
    about:
      "Build a worksheet page in a free page designer. Add text, images, boxes and lines. Move, resize and restyle every item, set the page background, upload your own .ttf fonts, and use the built-in page layouts. Save your page as a template and use it again in this tool or in the Mass Elimination Mystery Book Maker. Download one print-ready Letter page as a PDF. Everything runs in your browser.",
    category: "Generators",
    icon: "Table",
    keywords: [
      "worksheet builder",
      "worksheet maker",
      "printable worksheet",
      "page designer",
      "worksheet template",
      "lesson worksheet",
      "pdf worksheet",
      "classroom worksheet",
      "page layout",
    ],
  },
  {
    slug: "logic-grid-mystery-maker",
    puzzleGroup: puzzleGroupFor("logic-grid-mystery-maker"),
    name: "Logic Grid Mystery Book Maker",
    description: "Build solver-verified WHO / WHAT / WHERE logic-grid mystery books.",
    about:
      "Build a book of classic logic-grid mysteries. Each case gives five suspects, five weapons and five rooms, a set of evidence clues, a blank suspect-and-weapon / suspect-and-room grid, and WHO / WHAT / WHERE answer lines. A brute-force solver rejects any case with more than one solution. Export a print-ready interior with weapon cards, clues, grids and a separate answer key. Everything runs in your browser.",
    category: "Puzzles",
    icon: "Grid3x3",
    keywords: [
      "logic grid",
      "logic puzzle book",
      "who what where",
      "murder mystery puzzle",
      "suspects weapons rooms",
      "deduction grid",
      "printable logic puzzle",
      "answer key",
      "puzzle book generator",
    ],
  },
  {
    slug: "detective-puzzle-maker",
    puzzleGroup: puzzleGroupFor("detective-puzzle-maker"),
    name: "Illustrated Case File Maker",
    description: "Generate illustrated detective case pages with portraits, clues and answer lines.",
    about:
      "Build a complete detective puzzle from a verified deduction engine. Choose the investigation type, difficulty, candidate count and clue count, or start with the five-part Blackwood case preset. The illustrated case-file edition gives every investigation a nine-person cast with portraits, witness statements, an illustrative scene reference, a blank attribute grid and an answer line. Every clue is tested against the full candidate roster and a section is rejected unless exactly one candidate remains. Add cases to a chaptered puzzle book, review the elimination proof and answer key, then export a print-ready interior, a separate answer key, an editable manuscript or your candidate data as CSV. Everything is generated in your browser.",
    category: "Puzzles",
    icon: "Fingerprint",
    keywords: [
      "detective puzzle",
      "detective puzzle generator",
      "illustrated puzzle book",
      "case file puzzle",
      "murder mystery puzzle",
      "deduction puzzle",
      "logic puzzle book",
      "puzzle book",
      "answer key",
      "printable detective game",
    ],
  },
  {
    slug: "solitaire",
    name: "Solitaire",
    description:
      "Play classic Klondike solitaire in your browser. Draw one or three cards, undo a move and keep your deal after a reload.",
    about:
      "Classic Klondike solitaire with one 52-card deck and seven columns. Build four foundations from ace to king, move cards between columns in descending order with alternating colours, and turn over the cards underneath. Draw one or three cards from the deck, undo any move, and double-tap a top card to send it to its foundation. Moves and time are counted, and the deal saves in this browser so a reload does not lose your game. The draw-one and draw-three settings are saved too. Everything runs in your browser and nothing is uploaded.",
    category: "Games",
    icon: "Spade",
    gameGroup: "Play now",
    difficulty: "Easy",
    gameLength: "5–15 min",
    keywords: [
      "solitaire",
      "klondike",
      "card game",
      "patience",
      "play solitaire",
      "classic card game",
      "free solitaire",
      "solitaire online",
    ],
    status: "new",
  },
  {
    slug: "spider-solitaire",
    name: "Spider Solitaire",
    description:
      "Play Spider solitaire with one, two or four suits. Build runs from king to ace, deal ten cards at a time and undo any move.",
    about:
      "Spider solitaire uses two decks, ten columns and eight sets. Build a full run from king down to ace in one suit to send it home; eight sets win the deal. A group of cards moves only when it is one suit and in order, and any card can rest on a card one rank higher. Choose one suit for an easy game, two for a medium game or four for the full game. Deal ten cards at a time onto every column, undo any move, and keep your deal after a reload. Everything runs in your browser and nothing is uploaded.",
    category: "Games",
    icon: "Rows3",
    gameGroup: "Play now",
    difficulty: "Easy to hard",
    gameLength: "10–30 min",
    keywords: [
      "spider solitaire",
      "spider",
      "two deck solitaire",
      "card game",
      "play spider solitaire",
      "free solitaire",
      "solitaire online",
      "one suit spider",
      "hard solitaire",
    ],
    status: "new",
  },
  {
    slug: "freecell",
    name: "FreeCell",
    description:
      "Play FreeCell with four free cells and eight columns. Every card is face up, so you can plan the whole deal.",
    about:
      "FreeCell puts all 52 cards face up in eight columns. Move cards in descending order with alternating colours, and use the four free cells above the board to hold single cards. Build each foundation from ace to king. A run moves as a group when you have enough free cells and empty columns for it, and double-tapping a top card sends it to its foundation. Undo any move and keep your deal after a reload. Everything runs in your browser and nothing is uploaded.",
    category: "Games",
    icon: "LayoutGrid",
    gameGroup: "Play now",
    difficulty: "Medium",
    gameLength: "10–25 min",
    keywords: [
      "freecell",
      "free cell",
      "freecell solitaire",
      "card game",
      "play freecell",
      "free solitaire",
      "solitaire online",
      "eight columns",
    ],
    status: "new",
  },
  {
    slug: "pyramid-solitaire",
    name: "Pyramid Solitaire",
    description:
      "Clear a pyramid of cards by pairing exposed cards that add to 13. A king goes alone.",
    about:
      "Pyramid solitaire deals 28 cards into seven rows. Only cards with nothing below them can be removed. Pair two exposed cards that add to 13 — ace counts as one, jack eleven, queen twelve — and a king goes on its own. Draw from the deck one card at a time and use the top waste card with a pyramid card, or turn the waste back over when the deck runs out. Undo any move, and keep your deal after a reload. Everything runs in your browser and nothing is uploaded.",
    category: "Games",
    icon: "Shapes",
    gameGroup: "Play now",
    difficulty: "Easy",
    gameLength: "5–10 min",
    keywords: [
      "pyramid solitaire",
      "pyramid",
      "pyramid card game",
      "pairs add to 13",
      "card game",
      "play pyramid solitaire",
      "free solitaire",
      "solitaire online",
    ],
    status: "new",
  },
  {
    slug: "chess",
    name: "Chess",
    description:
      "Play chess against the computer or another person. Every rule works, including castling and en passant, and the game saves after a reload.",
    about:
      "A full chess game in your browser. Play White or Black against a computer with three levels, from a quick game to one that looks three moves ahead. Every rule works: castling, en passant, pawn promotion with a choice of piece, check, checkmate, stalemate and the draw rules for fifty moves and too few pieces. Legal moves show as dots when you pick a piece, the last move and a check stand out, and you can undo a move, flip the board or start again. Your record covers the game in this browser, and the whole game saves after a reload. Everything runs on your device and nothing is uploaded. Signed-in members can also play another person at the Play page, with a chat beside the board.",
    category: "Games",
    icon: "Grid3x3",
    gameGroup: "Play now",
    difficulty: "Medium to hard",
    gameLength: "5–60 min",
    keywords: [
      "chess",
      "play chess",
      "chess against computer",
      "free chess game",
      "chess online",
      "board game",
      "strategy game",
      "two player game",
    ],
    status: "new",
  },
  {
    slug: "checkers",
    name: "Checkers",
    description:
      "Play checkers against another person in a room with chat. Jumps are forced, and a man that reaches the far row becomes a king.",
    about:
      "A two-player checkers room. English draughts rules: men move one diagonal step forward, kings move and jump in any diagonal direction, and a capture is forced when one is open. A jump that can go on must go on, so chains keep the turn. A man that reaches the far row is crowned at once. The game ends when one side has no pieces or no move, and a long run without a capture or a man move is a draw. The server checks every move and keeps the position. Share the room link or code, chat beside the board, offer a draw or ask for a rematch when the game ends. The game goes on both player records.",
    category: "Games",
    icon: "Shapes",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "10–30 min",
    keywords: [
      "checkers",
      "play checkers",
      "draughts",
      "checkers online",
      "two player checkers",
      "board game",
      "strategy game",
      "two player game",
    ],
    status: "new",
  },
  {
    slug: "connect-four",
    name: "Connect Four",
    description:
      "Play Connect Four against another person in a room with chat, or against the computer at easy, normal and hard.",
    about:
      "A two-player Connect Four room. Pick a column and your disc falls to the lowest free space. Four discs in a row win, across, down or on a slant. A full column takes no more discs, and a full board with no line of four is a draw. The server checks every drop and keeps the board, so both screens always match. Share the room link or code, chat beside the board, offer a draw, or ask for a rematch when the game ends. A private game against the computer starts at once: easy drops anywhere, normal takes a win or blocks yours, and hard looks a few moves ahead. The game goes on both player records.",
    category: "Games",
    icon: "Grid3x3",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "5–15 min",
    keywords: [
      "connect four",
      "connect 4",
      "play connect four",
      "connect four online",
      "two player connect four",
      "four in a row",
      "board game",
      "strategy game",
    ],
    status: "new",
  },
  {
    slug: "hustle-squares",
    name: "Hustle Squares",
    description:
      "Answer business, tech, logic and trivia questions to claim squares on a 3 by 3 grid. Three in a row wins.",
    about:
      "A two-player trivia room on a 3 by 3 grid. Pick an empty square and a question appears. A right answer claims the square. A wrong answer passes the same question to the other player, who can steal the square; if both are wrong the square stays open, so either side can go back for it. Nine presenters fill the board, and the person in a square asks its question. Three squares in a row wins, across, down or on a slant. A board that fills without a line is won by the side with more squares. Questions cover business and finance, tech and AI, logic and riddles, and general knowledge. The server checks every answer and holds the board, so both screens match. Share the room link, chat beside the grid, and start a rematch when the game ends. A private game against the computer starts at once: easy answers about half the questions, and hard answers nearly all of them. The game goes on both player records.",
    category: "Games",
    icon: "Blocks",
    gameGroup: "Play now",
    difficulty: "Medium",
    gameLength: "5–15 min",
    keywords: [
      "hustle squares",
      "trivia game",
      "business trivia",
      "knowledge game",
      "tic tac toe trivia",
      "two player quiz",
      "tech trivia",
      "board game",
    ],
    status: "new",
  },
  {
    slug: "dice-bingo",
    name: "Dice Bingo",
    description:
      "Roll two dice and mark your 5 by 5 card. Play with 2 to 8 players on one device, or open a private online room with a code.",
    about:
      "Dice Bingo is a multiplayer dice-and-bingo game for 2 to 8 players. Each player gets a different 5 by 5 card with 24 numbers and a FREE centre. On your turn, roll two six-sided dice. You can mark a face on its own, or join the two faces into a two-digit number in either order. A 1 and a 6 let you mark 1, 6, 16 or 61. You mark one matching space per roll, then the turn passes. Every card holds 24 different numbers from 1 to 66. No number appears twice on one card. If the dice make no unmarked space on your card, you can re-roll both dice. Each player gets 3 re-rolls per game. With no re-rolls left, you pass the turn. When bonus rolls are on, a double or a total of 7 on a marking roll gives one more roll. Pick the winning pattern: a line, the X, four corners or a full house. Play on one device with pass-and-play, or sign in and open a private online room. Up to 8 players join with a 6-character code or an invite link. The host sets the winning pattern, player seats, turn timer, bonus rolls, fresh cards and game type. Advanced games can add one Wild Card per player. The server rolls the dice, checks every mark and keeps each card private, so every screen sees the same game. A player who reloads keeps their seat and card. Sound effects, confetti and a winner screen are included.",
    category: "Games",
    icon: "Dices",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "5–20 min",
    keywords: [
      "dice bingo",
      "dice game",
      "bingo game",
      "multiplayer bingo",
      "online bingo",
      "family game",
      "party game",
      "roll dice",
      "bingo card",
      "2 player game",
      "group game",
    ],
    processingNote: "Online rooms use our server",
    status: "new",
  },
  {
    slug: "2048",
    name: "2048",
    description:
      "Slide numbered tiles, join equal pairs and build the 2048 tile. Your board and best score save in this browser.",
    about:
      "A browser game of 2048 on a 4 by 4 board. Move every tile up, down, left or right with the arrow keys, the on-screen arrows or a swipe. Two equal tiles that meet join into one tile worth twice as much, and the joined value adds to your score. Each move that changes the board puts a new 2 or a 4 in an empty cell. Join two 1024 tiles to make 2048 and a short notice appears; you can then keep playing for a bigger score. The game ends when the board is full and no pair can join, and undo takes back a move. The board, the score and the best score save in this browser, so a reload does not lose your game. Everything runs on your device and nothing is uploaded.",
    category: "Games",
    icon: "Blocks",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "5–20 min",
    keywords: [
      "2048",
      "play 2048",
      "2048 game",
      "number tiles",
      "tile puzzle",
      "merge tiles",
      "slide tiles",
      "browser game",
      "free game",
    ],
    status: "new",
  },
  {
    slug: "breakout",
    name: "Breakout",
    description:
      "Break glowing bricks with a ball and paddle. Pick a ball and paddle style, grab power-ups and save your best score.",
    about:
      "A bright twist on the classic brick breaker. Move the paddle with the mouse, a finger or the arrow keys, then launch the ball and clear every brick on the board. Each level builds a new random brick layout, and every try can look different. Classic mode has five levels, Endless mode keeps going with faster balls and new boards, and the Daily board gives everyone the same bricks each day. Thirteen brick types bring their own effects: glass breaks in one hit; crystal takes two hits; obsidian takes three hits; ember bursts and breaks nearby bricks; mystery always drops a power-up; float hovers around the row and takes two hits; splitter takes two hits and breaks into two shards; frost slows the ball for three seconds; spring speeds the ball up; and gold gives bonus points. Later levels add steel bricks that never break, movers that slide sideways, and a boss brick with ten hits. Choose from four ball styles and four paddle styles, each with its own width, speed and bounce. Catch falling power-ups for multiball, a wide paddle, a slow ball, fireball, an extra life and a catching paddle. Play with a mouse, a finger drag or the arrow keys on a phone or computer. Sound, a reduce-motion switch, auto-pause, a saved run you can continue, run stats with a share result and a copy-board link are included. Your best score saves in this browser. Everything runs on your device and nothing is uploaded.",
    category: "Games",
    icon: "Blocks",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "3–10 min",
    keywords: [
      "breakout",
      "break out game",
      "brick breaker",
      "ball and paddle game",
      "arcade game",
      "play breakout",
      "browser game",
      "free game",
      "paddle game",
    ],
    status: "new",
  },
  {
    slug: "neon-shift",
    name: "Neon Shift — Maze Chase",
    description:
      "Play a neon maze-chase arcade game. Eat every energy shard, grab power cores, dodge six enemy types and clear 10 worlds.",
    about:
      "A neon maze-chase arcade game inspired by the classic Pac-Man formula. Play as VEX, a glowing energy runner, and clear each sector by eating every energy shard while avoiding six kinds of security programs. Hunter chases you by the shortest path; Scanner predicts your next turn; Infector leaves slowing corruption; Phantom fades out and guards key pickups; Roller charges fast in straight lines; and the Overlord boss waits every 10th sector with a three-layer shield that only three disruption cores can break. Every board is built from a seed, with loops, shortcuts, side tunnels and a fair path to every pickup. Eat Overcharge cores to turn enemies blue and stun them for points, and grab data cores, artifacts and E terminals for extra rewards. Nine power-ups fill one slot and fire on Space: Phase Shift, Time Freeze, Magnetic Field, Quantum Dash, Cloak, Replicator, EMP Burst, Rewind and Overdrive. Four modes include Classic (100 sectors across 10 themed worlds), Infinite Shift (endless random boards), Daily Protocol (one shared seeded sector each day) and Time Attack (clear sectors before the clock runs out). Between sectors spend upgrade points on speed, power length, magnet reach, shields, dash cooldown and bonus score, and unlock six VEX skins with data cores. Play with arrow keys, WASD, a finger drag or swipe on a phone. Sound, reduce motion, auto-pause, a saved run you can continue, boss fights and shareable result links are included. Best scores and progress save in this browser. Everything runs on your device and nothing is uploaded.",
    category: "Games",
    icon: "Ghost",
    gameGroup: "Play now",
    difficulty: "Medium",
    gameLength: "5–25 min",
    keywords: [
      "neon shift",
      "pac man clone",
      "pacman game",
      "maze chase",
      "maze game",
      "arcade game",
      "neon maze",
      "ghost maze",
      "play pacman",
      "browser game",
      "free arcade game",
    ],
    status: "new",
  },
  {
    slug: "fluxball",
    name: "Fluxball 2030 — Pinball",
    description:
      "Play neon pinball with real flipper physics, six themed tables, missions, bosses, power-ups, multiball and a jackpot.",
    about:
      "Fluxball 2030 is a neon arcade pinball game with a real physics engine: gravity, momentum, moving flippers and fixed-step collisions keep the ball fast and fair. Launch the ball up the right lane, then work the left and right flippers. Each table has pop bumpers, slingshots, a spinner, four drop targets, a loop and ramp sensor, and a gold core for jackpots. Six themed machines are ready to play: Cyber City, Galaxy Wars, Inferno, Deep Blue, Haunted House and Machine World. Every table has four missions. Finish them all to wake its boss, then hit the core to break the boss shield and unlock the 100,000 super jackpot. Fill the Flux meter with bumper, target and ramp hits, then press Shift for one of twelve power-ups: multiball, score boost, super flippers, magnet mode, mega bumper, ball save, slow time, jackpot rush, target lock, extra ball, energy shield or chaos mode. Rapid hits raise the combo multiplier up to ×8. Six game modes include Classic (three balls), Multiball Mayhem, Time Attack (90 seconds), Boss Rush, the Daily Challenge with a shared event and Endless Flux, where each round builds a new fair random table with valid flippers and reachable targets. Choose from five ball types and unlock them with credits earned from your score. Play with arrow keys, Space and Shift on a computer, or tap the table edges and buttons on a phone. Nudging works with a tilt warning and penalty. Sound, reduce motion, auto-pause, best scores, credits and unlocks save in this browser. Daily and Endless runs can post to the online leaderboards when you sign in.",
    category: "Games",
    icon: "Sparkles",
    gameGroup: "Play now",
    difficulty: "Medium",
    gameLength: "3–15 min",
    keywords: [
      "pinball",
      "pinball game",
      "fluxball",
      "fluxball 2030",
      "arcade game",
      "neon pinball",
      "browser game",
      "free game",
      "flipper game",
      "play pinball",
    ],
    status: "new",
  },
  {
    slug: "crystal-crush",
    name: "Crystal Crush 2030 — Match 3",
    description:
      "Play a polished match-3 puzzle adventure with 250 levels, 10 worlds, special crystals, combos, obstacles, bosses, boosters, an endless mode and a daily challenge.",
    about:
      "Crystal Crush 2030 is a match-three puzzle adventure. Swap adjacent crystals on an 8 by 8 board. Match three or more to clear them. New crystals fall from above and can start chain reactions. Four crystals in a row make a Lightning Crystal that clears a full row or column. A T or L shape makes a Bomb Crystal. Five in a row makes a Nova Crystal that clears one color. A huge match makes a Chaos Crystal that fires three Lightning blasts. Swap two special crystals for strong combo attacks. The campaign has 250 levels across 10 themed worlds, from Crystal Forest to The Void. Every 25th level is a boss fight with a health bar and changing hazards. Level goals include score attack, crystal collection, obstacle breaker, treasure hunt, crystal rescue and timed challenges. Ten obstacles include ice, stone, chains, cages, spreading slime, dark matter, metal blocks, portals, frozen cores and void blocks. Special events add double score, golden points, void invasion, magic storms, treasure drops and more. Nine boosters help when you are stuck: hammer, row blaster, column blaster, crystal bomb, rainbow wand, color collector, shuffle, extra moves and time freeze. Score well to earn up to three stars. Stars, XP and Keeper levels unlock boosters, evolved crystals and relics in the Crystal Collection book. Infinite Crush builds harder random puzzles forever and carries your score and crystals from depth to depth. The Daily Challenge gives everyone the same seeded puzzle for the day with a win streak. Play with a mouse or a finger. Tap two crystals, or drag one onto its neighbor. Pause with Escape or P. Sound, music, reduce motion, color blind aids and all progress save in this browser. Everything runs on your device.",
    category: "Games",
    icon: "Gem",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "3–20 min",
    keywords: [
      "crystal crush",
      "crystal crush 2030",
      "match 3",
      "match three game",
      "match3 puzzle",
      "candy crush style",
      "puzzle game",
      "gem game",
      "jewel game",
      "crystal game",
      "browser game",
      "free puzzle game",
    ],
    status: "new",
  },
  {
    slug: "space-defender",
    name: "Space Defender 2030 — Arcade Shooter",
    description:
      "Play a vertical space shooter with 120 missions, 12 galaxies, 10 ships, 12 enemy types, bosses, hazards, weapon evolution and six arcade modes.",
    about:
      "Space Defender 2030 is a vertical arcade space shooter. Fly your ship at the bottom of the screen, shoot incoming enemy formations, dodge projectiles and defeat the Void Collective. The campaign has 120 missions across 12 galaxies, from Solar Frontier to Final Frontier. Each galaxy has its own colours, enemy pool and hazard: asteroids, space mines, meteor showers, black holes, solar flares or electric storms. Missions include elimination, energy core collection, survival, station defense, rescue, assault, time attack and boss fights. Every galaxy ends with a boss fight against one of ten commanders such as the Iron Titan, the Swarm Queen and the Void Emperor. Bosses have armor pods, an exposed core, three attack phases and several attack patterns. Twelve enemy types behave in different ways: scouts, interceptors, bombers, snipers, shield guards, swarmers, motherships, phantoms, hunter drones, destroyers, repair units and kamikazes. Ten formations, from V wedges to circle orbits and ambushes, are combined at random with fair warning gaps. Ten primary weapons cover five base types that evolve up to level 5 during a run: the Laser Cannon widens into a beam array, the Plasma Blaster gains splash, the Spread Cannon fires wider fans, the Seeker Gun fires more homing shots and the Railgun pierces more ships. Fire homing missiles with Shift and use your ship ability with E. Fifteen power-ups drop from enemies, including double damage, rapid fire, shields, extra lives, EMP, mega bomb, time slow and a score multiplier. Ten ships have their own speed, armor, firepower and ability: Precision Beam, Overdrive, Shield Barrier, Cloak, Plasma Burst, Missile Barrage, Chain Lightning, Multi-Cannon Barrage, Rebirth and Phase Teleport. Seven modes are included: Campaign, Endless Invasion with random formations, events and a boss every 10 waves, Boss Rush with all 10 bosses, Survival in an asteroid field, Time Attack, Defense Command to protect Earth's station, and a Daily Galactic Challenge that gives every pilot the same seeded battle. Random events include alien invasion, asteroid storm, weapon overload, double score, mothership arrival, goldenship, black hole, reinforcements and final countdown. Consecutive kills build a combo multiplier up to x8, and accuracy above 80%, 90% or 95% adds a bonus at mission end. Credits unlock new ships and upgrades for engine, armor, shields, weapons, targeting, energy, missiles and repair. The pilot profile tracks level, kills, bosses, missions, best scores and eight achievements. Play with arrow keys or WASD, hold Space to fire, use Shift for missiles and E for the ship ability on a computer. On a phone, drag on the sky to move and fire. Sound, reduce motion, auto-pause, a saved run you can continue, and copy result are included. Progress and best scores save in this browser. Daily Challenge and Endless Invasion runs can post to the online leaderboards when you sign in. Everything else runs on your device and nothing is uploaded.",
    category: "Games",
    icon: "Rocket",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "3–20 min",
    keywords: [
      "space defender",
      "space defender 2030",
      "space shooter",
      "space invaders",
      "arcade shooter",
      "galaxy shooter",
      "vertical shooter",
      "boss rush",
      "arcade game",
      "browser game",
      "free game",
      "shoot em up",
    ],
    status: "new",
  },
  {
    slug: "maze-runner-x",
    name: "Maze Runner X 2030 — Arcade Maze Game",
    description:
      "Play a neon top-down maze game with 250 campaign mazes in 10 worlds, 10 maze guardians, 5 enemy types, traps, power-ups, 8 modes, upgrades, robot skins and online leaderboards.",
    about:
      "Maze Runner X 2030 is a modern arcade maze game about speed, planning and escape. You guide REX, a small explorer robot with a glowing blue core, through top-down neon mazes. Collect every energy orb, find the keys and press every pressure plate to open the exit, then reach it before the timer runs out. The campaign has 250 mazes across 10 worlds: Neon City, Lost Jungle, Inferno Core, Frozen Labyrinth, Shadow Realm, Machine Works, Cosmic Drift, Ancient Temple, Cyber Dimension and The Final Labyrinth. Each world adds its own look, enemies and mechanics. Ground traps flare on a timer, cracked tiles fall away, ice makes you slide, dark zones limit your light, portals jump you across the maze, conveyor belts push you, laser grids warn and then fire, pressure plates open doors and shifting walls rewrite the paths. Every 25th maze is a guardian fight: collect three pink pylons to drop the guardian shield, touch the guardian while the shield is down, and do it three times while dodging laser beams and minions. Five enemies have clear looks and a red marker: Patrol Drones walk fixed routes, Hunter Bots chase you, Speed Stalkers dash down corridors, Shadow Crawlers fade and reappear, and Laser Guards fire timed beams. Eight power-ups help: Energy Shield, Speed Boost, Freeze Blast, Maze Scanner, Magnet, Emergency Teleport, Bonus Star and Extra Life. REX can dash into enemies to knock them out, send out a pulse that stuns nearby enemies and phase through cyan barriers and beams. Eight modes are included: Campaign, Classic Arcade, Time Attack, Survival, Endless Maze with procedural mazes that grow harder, six Challenge mazes, Boss Rush against all ten guardians and a Daily Maze that gives every pilot the same seed each day. Escape fast or last long to post on the online Daily and Endless leaderboards. Stars, coins, XP and cosmetic robot skins unlock in your profile, along with seven achievements and modest upgrades that never replace skill. Play with WASD or the arrow keys, Space to dash, E for pulse, Shift for phase, M for the map and P to pause, or drag inside the maze on a phone. Progress saves in this browser. No pay-to-win: skins change only how REX looks.",
    category: "Games",
    icon: "Waypoints",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "3–25 min",
    keywords: [
      "maze runner",
      "maze runner x",
      "maze runner x 2030",
      "maze game",
      "maze chase",
      "arcade maze",
      "neon maze",
      "pac man style",
      "boss rush",
      "daily maze",
      "endless maze",
      "browser game",
      "free arcade game",
      "robot game",
    ],
    status: "new",
  },
  {
    slug: "skyhopper",
    name: "Skyhopper 2030 — Platform Adventure",
    description:
      "Play a modern side-scrolling platformer with 16 levels in 4 worlds, 4 bosses, power berries, coins, star ratings and hero skins.",
    about:
      "Skyhopper 2030 is a modern side-scrolling platform game in the classic run-and-jump style. You guide Pip, a small hero with a teal cap and orange scarf, across 16 hand-built levels in four worlds: Meadow March, Sunset Dunes, Frost Peaks and Neon Skyway. Run, jump on enemies, hit question blocks for coins and power berries, smash bricks as big Pip, and reach the flag before the clock runs out. Each world ends with a boss fight: stomp the boss three times (four for the final boss) to open the energy gate and reach the flag. Four enemy types keep every level different: Grumble walks a steady line, Hoppo hops after you, Flitter flies in a swaying path and Spikeback cannot be stomped. Checkpoints save your spot, and three lives keep each try fair. Controls are simple: A and D or the arrow keys move, Space, W or the up arrow jumps, and holding jump gives a higher jump and a bigger bounce off enemies. On a phone, use the Left, Jump and Right buttons below the game. Adventure mode unlocks levels one by one and rates each clear with up to three stars: one for the clear, one for beating par time and one for collecting 70% of the coins. Time Attack replays any unlocked level against the clock. Stars unlock six hero skins, and six achievements track your progress. Sound, music, a reduce-motion switch, pause and a saved profile are included. Everything runs on your device and nothing is uploaded.",
    category: "Games",
    icon: "Rabbit",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "3–20 min",
    keywords: [
      "skyhopper",
      "skyhopper 2030",
      "platformer",
      "platform game",
      "jump game",
      "mario style",
      "super mario style game",
      "side scroller",
      "arcade platformer",
      "boss levels",
      "browser game",
      "free game",
    ],
    status: "new",
  },
  {
    slug: "federation-quest",
    name: "Federation Quest — Space Adventure",
    description:
      "Play a side-scrolling space adventure. Visit 10 planets with 5 levels each, meet the planet leaders, collect 10 device parts and save Earth from the Planet Killer.",
    about:
      "Federation Quest is a side-scrolling space adventure. You are Nova, a pilot of the Earth Federation. An evil machine called the Planet Killer is coming to destroy Earth. Ten planets stand in its way, and each planet leader holds one part of a powerful device called the Nova Lance. Visit all 10 planets. Each planet is a new world with its own sky, terrain, colours and enemies. Each planet has 5 levels. Run and jump to the beacon at the end of each level. On level 5, talk to the planet leader. The leader gives you that planet's component. With all 10 components, the Nova Lance is ready. Level 51 takes you to Earth orbit, where you reach the console and fire the device to save Earth. Nova has a pulse blaster that stops enemies in one hit. You can also stomp normal enemies from above. Collect gold shards, find one hidden Stellar Core on each level, grab shields that block one hit, and save your spot at checkpoints. Stars reward the clear, the par time and 70% of the shards. Controls: A and D or the arrow keys move, Space, W or the up arrow jumps, and F, X or J fires the blaster. On a phone, use the Left, Blaster, Jump and Right buttons below the game. Your progress saves in this browser. Sound, music, pause and a reduce-motion switch are included. Nothing is uploaded.",
    category: "Games",
    icon: "Rocket",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "10–30 min",
    keywords: [
      "federation quest",
      "space game",
      "space adventure",
      "side scroller",
      "platformer",
      "sci fi game",
      "planet adventure",
      "save earth",
      "arcade game",
      "browser game",
      "free game",
    ],
    status: "new",
  },
  {
    slug: "battleship",
    name: "Battleship",
    description:
      "Play battleship against another person. Pick from ten seas, from classic ships and Star Battle to pirates, wizards, a cold war, vikings, ghosts, aliens and the kraken.",
    about:
      "A two-player battleship room with ten seas. Place your side on your own sea, then take turns to fire at the other sea. A hit is a hit, a miss is a miss, and a unit sinks when every one of its squares is hit. The classic fleet is the game from the box. Star Battle is a 10 by 10 sector of our own starships with one scan that counts ship squares in a small area. The pirate fleet has one broadside that fires a whole row or column. The fast battle is smaller and gives you another shot when you sink a ship. Wizards and warlocks host a dragon, a troll, a warlock, imps and a golem, and each side has one scry. Cold War fleets put two big powers on one sea with one salvo of a whole row or column. Viking raid and Alien swarm each have a scout. Ghost fleet gives another shot after a sink. Kraken hunt is a deep 8 by 8 sea with one depth charge. Every sea has its own colour, and the board shows hit bursts, miss rings, scan areas and the length of each unit. The server holds both fleets and shows each player only what they may see: sunk ships appear, afloat ships stay hidden. Share the room link or code, chat beside the boards, and ask for a rematch when the game ends. The game goes on both player records.",
    category: "Games",
    icon: "Grid3x3",
    gameGroup: "Play now",
    difficulty: "Easy to learn",
    gameLength: "10–40 min",
    keywords: [
      "battleship",
      "play battleship",
      "battleship online",
      "star trek battleship",
      "pirate battleship",
      "sea battle",
      "board game",
      "two player game",
    ],
    status: "new",
  },
  {
    slug: "adventure-game-studio",
    appUrl: "/studio",
    name: "Adventure Game Studio",
    description: "Build and play point-and-click adventure games — no code, no install.",
    about:
      "Quest Forge is a full point-and-click adventure studio in your browser, inspired by Adventure Game Studio. Paint rooms, draw walkable areas and walk-behind masks, place characters and hotspots, and wire up Look, Interact, Talk and Use-item responses with a visual action builder. Add inventory, dialogue, quests, journals, card games and minigames, then play your game instantly. Three complete adventures ship as templates, and projects autosave locally and export to a single playable HTML file you can share anywhere. Quest Forge remains its own app — this page connects to the studio running from its own project, so changes there appear here without a rebuild or a copy inside this site.",
    category: "Games",
    icon: "Gamepad2",
    gameGroup: "Build a game",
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
    slug: "daily-word-guess",
    name: "Daily Word Guess",
    description:
      "Guess a hidden five-letter word in six tries, or play private rounds from your own word list.",
    about:
      "A daily word game and a private custom-list game in one place. The daily answer is the same for every player on an Eastern date, and the server reveals it only after the round ends. Daily guesses are checked against the public-domain ENABLE five-letter dictionary. You can start at once without an account. Create, paste, import, edit, export, archive and delete your own word lists; choose a word length from 3 to 12 letters and 4 to 10 tries. Lists stay in your browser and are never uploaded. Repeat letters use real occurrence counting, and every colour also has a symbol and a text label for colour-vision and screen-reader use. The app has its own pages at /word-guess.",
    category: "Games",
    icon: "Grid3x3",
    gameGroup: "Play now",
    difficulty: "Easy",
    gameLength: "2–5 min",
    keywords: [
      "daily word guess",
      "wordle",
      "word game",
      "daily puzzle",
      "guess the word",
      "word list game",
      "custom wordle",
      "five letter word",
      "classroom word game",
    ],
    status: "new",
  },
  {
    slug: "campaignlane",
    appUrl: "/campaignlane",
    name: "CampaignLane AI Studio",
    description: "Plan full marketing campaigns, research and books with AI specialists.",
    about:
      "CampaignLane is a marketing studio: twenty marketing specialists plus author, marketer and product profiles plan and produce a complete campaign from one brief. Work through the seven-step wizard — tasks, brand kit, funnel design, details, settings, customize and review — or brief a single specialist, then watch progress stream in and download the deliverables. It also includes keyword research, Pinterest planning, KDP Book Studio for Amazon books, and an Atticus-style Book Builder that exports PDF and EPUB. It runs inside this site at /campaignlane, so there is nothing to start or install, and every AI call goes through OpenRouter.",
    category: "Marketing",
    icon: "Megaphone",
    keywords: [
      "campaignlane",
      "marketing campaign",
      "ai marketing",
      "ollama",
      "funnels",
      "copywriting",
      "book studio",
    ],
    processingNote: "AI calls go through our server",
  },
  {
    slug: "reel-signal",
    name: "ReelSignal",
    description:
      "Research YouTube with live data: search up to 500 videos, compare channels, find keywords and hashtags, read comments, and run an AI brief on a saved project.",
    about:
      "ReelSignal is a YouTube research app inside TryTools. It uses the official YouTube Data API v3. Search videos with filters for order, length and upload date, and read up to 500 results. Search channels and compare subscribers, videos and views. The keyword tool builds a table from the tags, hashtags and repeated title words of up to 200 videos. Trending shows the top 50 videos in each country. The comment reader loads up to 500 top comments. Every table sorts, filters and downloads as CSV. Signed-in users can save videos and channels. Results are cached in MongoDB to protect the daily API quota. Signed-in users can create research projects, add videos, channels, keywords and comments from any search, and run an AI brief on the list with their own AI key. The app has its own pages at /reel-signal.",
    category: "Marketing",
    icon: "Compass",
    keywords: [
      "reel signal",
      "youtube research",
      "youtube keyword tool",
      "youtube seo",
      "youtube tags",
      "video tags",
      "channel research",
      "youtube trends",
      "video ideas",
      "keyword research",
      "youtube search",
    ],
    status: "new",
  },
  {
    slug: "clipwright",
    appUrl: "/clipwright",
    name: "Clipwright Studio",
    description:
      "Plan, record and edit videos in your browser: storyboard, teleprompter, screen recorder, captions and a multitrack timeline.",
    about:
      "Clipwright Studio is a video workspace that runs and saves in your browser. Plan a video in six steps: build a storyboard from a template or write it scene by scene, read your script in the teleprompter, find short clips for social video, record your camera, your screen or both with your microphone, trim a long recording in Cuts, then edit on a timeline with video, overlay and audio tracks. The editor adds text, stickers, shapes and captions, plus transitions, effects, colour, sound level, fades and speed. Export the finished video, save a project file or backup, or keep projects, brand details and media on your device. There is no account and nothing is uploaded. The studio has its own page at /clipwright.",
    category: "Video",
    icon: "Clapperboard",
    keywords: [
      "clipwright",
      "video editor",
      "video editing",
      "edit video",
      "video maker",
      "video studio",
      "video timeline",
      "timeline editor",
      "video planner",
      "storyboard",
      "storyboard maker",
      "teleprompter",
      "prompter",
      "script reader",
      "shorts",
      "short clip finder",
      "screen recorder",
      "camera recorder",
      "webcam recorder",
      "record screen",
      "video captions",
      "subtitles",
      "trim video",
      "video trimmer",
      "video transitions",
      "video effects",
      "export video",
    ],
    status: "new",
  },
  {
    slug: "clipwright-storyboard",
    appUrl: "/clipwright/storyboard",
    name: "Clipwright Storyboard",
    description:
      "Build a video storyboard scene by scene with narration, on-screen words and shot notes, then send it to the Prompter.",
    about:
      "Clipwright Storyboard is the planning tool of Clipwright Studio. Start from a template or a blank project, then add scenes with titles, narration, on-screen words, visuals and shot notes. Scene times add up as you write. When the story is ready, open the Prompter to read the same script on camera. Projects save in your browser and are shared with every other Clipwright tool.",
    category: "Video",
    icon: "Clapperboard",
    keywords: [
      "storyboard",
      "storyboard maker",
      "storyboard builder",
      "video storyboard",
      "video planner",
      "scene planner",
      "video script",
      "script outline",
      "shot list",
      "clipwright storyboard",
    ],
    status: "new",
  },
  {
    slug: "clipwright-prompter",
    appUrl: "/clipwright/prompter",
    name: "Clipwright Prompter",
    description:
      "Read your script on camera with a scrolling teleprompter, adjustable text size and speed, and record your voice.",
    about:
      "Clipwright Prompter scrolls your Storyboard script in large text with adjustable size and speed, a mirror option and full screen mode. Record your voice with the microphone while you read, then fit the scene times to the recording length. The voice recording stays with the project, so the Recorder and the Editor can use it.",
    category: "Video",
    icon: "MonitorPlay",
    keywords: [
      "teleprompter",
      "prompter",
      "script reader",
      "prompter app",
      "read script on camera",
      "voice recorder",
      "record voice",
      "narration recording",
      "clipwright prompter",
    ],
    status: "new",
  },
  {
    slug: "clipwright-recorder",
    appUrl: "/clipwright/recorder",
    name: "Clipwright Recorder",
    description:
      "Record your camera, your screen or both with your microphone, with your script and Prompter voice recording at hand.",
    about:
      "Clipwright Recorder captures your camera, your screen or a combined picture with your camera in the corner, plus microphone and computer audio. Your Storyboard script shows next to the recording stage, and the voice recording from the Prompter plays in the same page. Save the recording to Cuts or download it. Nothing is uploaded; recordings stay on your device.",
    category: "Video",
    icon: "Camera",
    keywords: [
      "screen recorder",
      "camera recorder",
      "webcam recorder",
      "record screen",
      "record video",
      "video recorder",
      "record camera and screen",
      "interview recorder",
      "clipwright recorder",
    ],
    status: "new",
  },
  {
    slug: "clipwright-cuts",
    appUrl: "/clipwright/cuts",
    name: "Clipwright Cuts",
    description:
      "Add local video clips, set in and out points, add captions and render a trimmed video in your browser.",
    about:
      "Clipwright Cuts holds the cut list of a project. Add clips from your device or recordings from the Recorder, set in and out points with a preview player, add caption text for each clip, and render the cut list to a video file. Clips stay on your device, and the same cut list feeds the Shorts builder and the Editor.",
    category: "Video",
    icon: "Scissors",
    keywords: [
      "trim video",
      "video trimmer",
      "cut video",
      "video cutter",
      "clip trimmer",
      "video captions",
      "cut list",
      "clipwright cuts",
    ],
    status: "new",
  },
  {
    slug: "clipwright-shorts",
    appUrl: "/clipwright/shorts",
    name: "Clipwright Shorts",
    description:
      "Build shorts for YouTube Shorts, TikTok and Instagram Reels from your clips, or find short clip ideas in a long script.",
    about:
      "Clipwright Shorts builds vertical shorts from the clips in a project. Pick clips, set the part of each one to keep, choose YouTube Shorts, TikTok, Instagram Reels or a wide YouTube video, and the tool makes a new project with the pieces back to back. The clip finder also scans a long script or subtitle file for stand-alone moments that fit a target length.",
    category: "Video",
    icon: "Film",
    keywords: [
      "shorts maker",
      "youtube shorts",
      "tiktok video",
      "instagram reels",
      "short video maker",
      "vertical video",
      "short clip finder",
      "clips to shorts",
      "clipwright shorts",
    ],
    status: "new",
  },
  {
    slug: "clipwright-editor",
    appUrl: "/clipwright/editor",
    name: "Clipwright Editor",
    description:
      "Edit video on a multitrack timeline with trimming, transitions, titles, captions, effects, keyframes, sound tools and export.",
    about:
      "Clipwright Editor is the multitrack timeline of Clipwright Studio. Video, overlay and audio tracks hold clips, images, text, stickers, shapes and the Prompter voice recording. Trim and split, add transitions and effects, set colour and speed, keyframe position, scale, opacity and volume, add captions, then export the finished video. It runs in your browser with no account.",
    category: "Video",
    icon: "Layers",
    keywords: [
      "video editor",
      "video editing",
      "edit video",
      "timeline editor",
      "video timeline",
      "multitrack editor",
      "video transitions",
      "video effects",
      "video keyframes",
      "export video",
      "capcut alternative",
      "premiere alternative",
      "davinci resolve alternative",
      "clipwright editor",
    ],
    status: "new",
  },
  {
    slug: "clipwright-brand",
    appUrl: "/clipwright/brand",
    name: "Clipwright Brand kit",
    description:
      "Set your brand name, words and accent colour once, and every Clipwright tool uses them. Back up and restore projects.",
    about:
      "Clipwright Brand kit keeps the brand details that style every Clipwright tool: brand name, offer, audience, tone and accent colour. The accent colour styles previews, buttons and highlight bars across the Storyboard, Prompter, Recorder, Shorts and Editor. Save a backup file of all projects and brand details, restore a backup, or clear local data.",
    category: "Video",
    icon: "Palette",
    keywords: [
      "brand kit",
      "video brand kit",
      "brand colours",
      "accent colour",
      "backup projects",
      "restore backup",
      "clipwright brand",
    ],
    status: "new",
  },
  {
    slug: "moon-ritual-planner",
    name: "Personal Moon Ritual Planner",
    description:
      "Plan a simple ritual around your intention, your time, and the current or chosen moon phase.",
    about:
      "Make a ritual plan in under two minutes. Choose an intention, a moon phase, and 5, 10, 20 or 30 minutes. The planner builds an editable checklist that fits your time, your supplies and your movement needs. Every step can be checked, skipped, edited, added or reordered, and the “make this easier” controls give you a shorter, flame-free, no-supplies or seated-friendly version. Moon-phase meanings are suggestions you can ignore, and the tool makes no claim about outcomes. Your plan and journal save to your free account after sign-in, and nothing is stored for a guest. You can print a plan or export it as a text file.",
    category: "Planner",
    icon: "MoonStar",
    keywords: [
      "moon ritual",
      "ritual planner",
      "moon phase",
      "new moon ritual",
      "full moon ritual",
      "intention setting",
      "reflection",
      "journal",
      "wiccan",
      "pagan",
    ],
    processingNote: "Moon phase from our server",
    status: "new",
  },
  {
    slug: "sabbat-planner",
    name: "Sabbat Planner",
    description:
      "Build a Wheel of the Year calendar with dates you choose, preparation tasks and .ics export.",
    about:
      "Start from the common eight-observance Wheel or a blank calendar, then make it yours. Rename, add, remove and reorder observances. Set each date as fixed, astronomical, seasonal or custom, and see the date basis on every entry. Choose a hemisphere or set your own dates, and keep your manual dates when the year changes. Add preparation tasks with due dates and time estimates, use optional no-cost ideas, and keep private notes. Export an .ics calendar, a CSV task list or a print view. A free account is required to save, and nothing is stored for a guest. Location access is not used, and your calendar saves to your account.",
    category: "Planner",
    icon: "CalendarDays",
    keywords: [
      "sabbat",
      "wheel of the year",
      "samhain",
      "yule",
      "imbolc",
      "ostara",
      "beltane",
      "litha",
      "lughnasadh",
      "mabon",
      "pagan calendar",
      "wiccan calendar",
      "ics",
    ],
    processingNote: "Season dates from our server",
    status: "new",
  },
  {
    slug: "grimoire",
    name: "Grimoire",
    description:
      "Keep notes, rituals and references in a private notebook, with a clear label for where each note came from.",
    about:
      "A private notebook for notes, rituals, journal entries and references. Mark each entry as personal experience, tradition or teaching, a cited source, or unclassified, and add your own labels. Split one entry into sections when it mixes source notes, quotations and your own reflection, then label each section. Store source details once and link them to entries. Search titles, text, tags and reference details, then filter by type, provenance or tag. Everything saves to your free account after sign-in, and nothing is stored for a guest. Export a JSON backup or a Markdown archive, preview a backup before you import it, print one entry, or delete any entry or all saved data.",
    category: "Planner",
    icon: "NotebookPen",
    keywords: [
      "grimoire",
      "book of shadows",
      "notebook",
      "ritual journal",
      "pagan journal",
      "wiccan notes",
      "provenance",
      "citation",
      "references",
      "private notes",
      "backup",
    ],
    status: "new",
  },
  {
    slug: "herb-notebook",
    name: "Herb and Incense Notebook",
    description:
      "Keep spiritual associations, sources, personal notes, substitutions, allergies and cautions in separate fields.",
    about:
      "A private reference notebook for herbs, plants, incense, resins, essential oils and blends. Each entry keeps spiritual associations, cultural or historical notes, personal experience and health or safety notes apart, so a symbolic meaning is never shown as a health claim. Safety notes are your notes, with an optional source, a scope and a review date, and a clear label that TryTools does not assess them. Record allergies and sensitivities, substitutions such as no material, smoke-free or fragrance-free options, and the sources you used. Search names, notes, cautions, tags and sources, then filter by category, caution note, allergy note, alternative or source type. Everything saves to your free account after sign-in, and nothing is stored for a guest. Export a JSON backup or a Markdown archive, preview a backup before import, print one entry, save it as a PDF, or delete any entry or all saved data.",
    category: "Planner",
    icon: "Leaf",
    keywords: [
      "herb notebook",
      "herbal reference",
      "incense",
      "resin",
      "essential oil",
      "smoke-free",
      "fragrance-free",
      "allergy notes",
      "cautions",
      "sources",
      "substitutions",
      "private notebook",
      "backup",
    ],
    status: "new",
  },
  {
    slug: "tarot-journal",
    name: "Tarot Reflection Journal",
    description:
      "Log a spread, question, cards and your own interpretation, then return later to reflect on what you notice.",
    about:
      "A private tarot journal for readings and reflection. Record the date, deck, question or theme, and a spread. Use a neutral one-card or three-card template, or build your own positions and save them as a reusable spread. For each position, add a card name with upright, reversed, not used or a custom orientation, your keywords and your own interpretation. A reference meaning from a guidebook stays in a separate field with a source note, so it is never shown as your words. Add an overall reflection, tags and a follow-up date, then write a later reflection that is kept apart from the original entry. Search questions, notes, cards, decks and tags, filter by date, card-free options, deck, spread or reflection status, and show card counts only when you ask for them; counts describe saved entries and do not predict anything. Everything saves to your free account after sign-in, and nothing is stored for a guest. Export a JSON backup or a Markdown archive, preview a backup before import, print one reading, save it as a PDF, duplicate or archive a reading, or delete one reading or all saved data.",
    category: "Planner",
    icon: "Sparkles",
    keywords: [
      "tarot journal",
      "tarot readings",
      "spread log",
      "card meanings",
      "reflection journal",
      "reversed cards",
      "deck notes",
      "private journal",
      "reflection prompts",
      "backup",
    ],
    status: "new",
  },
  {
    slug: "ritual-builder",
    name: "Ritual Builder",
    description:
      "Create a simple practice that fits your time, space, budget, mobility and available supplies.",
    about:
      "A rule-based ritual planner for real life. Choose a theme or write a short intention, then set the time you have, the setting, your budget, the supplies you already own, your movement, and sensory and privacy needs. The builder uses a small set of transparent templates, not AI, and always offers a no-material path. Every step is editable, skippable and replaceable, and you can move steps, change the minutes or add your own. One-click adjustments rebuild the plan for shorter time, fewer steps, no supplies, seated use, quiet, fragrance-free or no open flame. The plan shows why constraints shaped it, warns when your edits run past the time budget without blocking you, and keeps an optional reflection. Nothing here asks you to burn, ingest or apply a substance, and no outcome is promised. Everything saves to your free account after sign-in, and nothing is stored for a guest. Save plans, duplicate them, save a blank template, print one plan, save it as a PDF, export a JSON backup or a Markdown copy, or delete one plan or all saved plans.",
    category: "Planner",
    icon: "Wand2",
    keywords: [
      "ritual builder",
      "ritual planner",
      "short ritual",
      "seated ritual",
      "no supplies",
      "smoke free",
      "fragrance free",
      "shared room",
      "accessibility",
      "printable ritual",
      "backup",
    ],
    status: "new",
  },
  {
    slug: "altar-inventory",
    name: "Altar and Supply Inventory",
    description:
      "Track the tools and supplies you already have, where they are, and what may need attention.",
    about:
      "A private organizer for the ritual and practice items you already own. Add an item with a category, an optional variant, a quantity count or a simple status, a storage location, a condition label, tags, an intended use in your own words and optional notes. Use the starter categories or add your own, and use a review date as a reminder. Search by name, notes, tags, location or meaning, then filter by category, quantity status, condition or storage location and sort by name, recent change, low status or location. The dashboard gives organizational counts only. Plan with what I have builds a checklist for an activity, season or personal plan from items already in the inventory, with set-aside and done marks, and it never subtracts a quantity automatically. There are no product recommendations, affiliate links, required supplies, safety assessments or built-in meanings. Everything saves to your free account after sign-in, and nothing is stored for a guest. Export a complete JSON backup, a CSV file for a spreadsheet or a Markdown list, print a filtered list or a checklist, save either as a PDF, import a backup after a preview with merge, skip or duplicate choices, and delete one item or all saved data.",
    category: "Planner",
    icon: "Boxes",
    keywords: [
      "altar inventory",
      "supply inventory",
      "what i have",
      "storage location",
      "supply checklist",
      "candles",
      "herbs",
      "crystals",
      "incense",
      "private inventory",
      "no shopping",
      "backup",
    ],
    status: "new",
  },
  {
    slug: "wedding-planner",
    name: "AURA Wedding Planner",
    description:
      "Plan a whole wedding in one workspace: budget, guests, vendors, seating, travel and the day itself.",
    about:
      "AURA Wedding Planner is a full planning workspace with its own sign-in and its own database. The dashboard holds tasks, meetings, milestones and live alerts, and the planning hub groups the work into five phases: planning and legal, design and media, events and catering, day-of logistics, and the return and registry. Each phase has its own pages — timelines, vendors, leads, contracts, vision board, music, photo and video, food and drink, invitations, guests, floor plans, transport and honeymoon — plus game packs for a bridal shower and a bachelor or bachelorette party, and a business side for proposals, invoices, items and client expenses. The planner is part of this app at /planner, with its own sign-in and its data in MongoDB. Opening the tool takes you straight to the workspace.",
    category: "Planner",
    icon: "HeartPulse",
    keywords: [
      "wedding planner",
      "wedding workspace",
      "wedding budget",
      "guest list",
      "seating plans",
      "wedding timeline",
      "vendor contracts",
      "honeymoon planner",
      "bridal shower games",
      "bachelorette party",
    ],
    processingNote: "Runs in a server workspace",
  },
  {
    slug: "slide-maker",
    name: "Slide Deck Maker",
    description:
      "Build a slide deck with layouts, pictures and speaker notes, then present it or download it as PowerPoint or PDF.",
    about:
      "Make a presentation in your browser. Start from a title slide, a title and text page, a section break, two columns, a picture page or a big number. Move, resize and restyle every text box, picture and shape. Pick a theme, set the background of each slide and add speaker notes. Press Present for a full screen show with arrow keys, speaker notes and a fade, push or wipe transition. Download the deck as a PowerPoint .pptx file with its notes and transitions, or as a PDF for printing. The deck saves in this browser, and no picture is uploaded.",
    category: "Generators",
    icon: "LayoutGrid",
    keywords: [
      "slide maker",
      "presentation maker",
      "powerpoint alternative",
      "pptx",
      "slide deck",
      "presentation slides",
      "speaker notes",
    ],
    status: "new",
  },
  {
    slug: "product-description-generator",
    name: "Product Description Generator",
    description: "Generate professional product descriptions from product names and specifications.",
    about:
      "Enter a product name, its features and its specifications, then get a ready-to-edit description and bullet points in a professional, friendly, luxury or playful tone. Add a brand, a target customer and keywords to shape the copy. Everything runs in your browser.",
    category: "Marketing",
    icon: "NotebookPen",
    keywords: ["product description", "product copy", "ecommerce description", "copywriting", "product listing"],
    popular: true,
    status: "new",
  },
  {
    slug: "amazon-listing-generator",
    name: "Amazon Listing Generator",
    description: "Create Amazon titles, bullet points, descriptions, and keywords.",
    about:
      "Build an Amazon listing draft from your product name, brand, features and specifications. Get a title under 200 characters, up to five bullet points under 250 characters each, a description and backend search terms under 250 characters. Search terms already used in the title are removed.",
    category: "Marketing",
    icon: "ListOrdered",
    keywords: ["amazon listing", "amazon title", "bullet points", "backend keywords", "seller tools"],
    status: "new",
  },
  {
    slug: "shopify-csv-converter",
    name: "Shopify CSV Converter",
    description: "Convert Excel spreadsheets and supplier catalogs into Shopify-compatible CSV files.",
    about:
      "Upload an Excel .xlsx file, CSV or TSV, or paste rows from a supplier catalog. The tool guesses which column holds each Shopify field, and you can change every match. Preview the result, then download a Shopify product CSV ready for the Products import page. Titles, prices, stock, SKUs, images, barcodes and weights are supported.",
    category: "Converters",
    icon: "Table",
    keywords: ["shopify csv", "excel to shopify", "product import", "supplier catalog", "csv converter"],
    status: "new",
  },
  {
    slug: "profit-margin-calculator",
    name: "Profit Margin Calculator",
    description: "Calculate selling price, costs, gross profit, and margins.",
    about:
      "Enter your product cost, selling price, selling fees and shipping cost to see gross profit, gross margin, markup and break-even price. A second panel works backwards: pick a target margin and get the price to charge.",
    category: "Calculators",
    icon: "Percent",
    keywords: ["profit margin", "markup", "gross profit", "selling price", "break even"],
    popular: true,
    status: "new",
  },
  {
    slug: "wholesale-pricing-calculator",
    name: "Wholesale Pricing Calculator",
    description: "Calculate wholesale, retail, distributor, and dealer pricing.",
    about:
      "Set your unit cost and the markup for each step of the chain. See the wholesale, distributor, dealer and retail price, plus the profit, margin and markup at every level. Add an MSRP to set a fixed retail price.",
    category: "Calculators",
    icon: "Calculator",
    keywords: ["wholesale price", "retail price", "distributor pricing", "dealer price", "msrp", "keystone"],
    status: "new",
  },
  {
    slug: "shipping-cost-calculator",
    name: "Shipping Cost Calculator",
    description: "Calculate shipping costs based on weight, dimensions, and destination.",
    about:
      "Enter the package weight and size in metric or imperial units, pick a destination zone and a service level, then see the actual weight, dimensional weight and billable weight. Get a clear cost breakdown with fuel surcharge and residential delivery. Rates are estimates from a simple zone table.",
    category: "Calculators",
    icon: "Truck",
    keywords: ["shipping cost", "postage calculator", "dimensional weight", "parcel weight", "delivery cost"],
    status: "new",
  },
  {
    slug: "ebay-fee-calculator",
    name: "eBay Fee Calculator",
    description: "Calculate eBay selling fees and estimated profits.",
    about:
      "Enter the sale price, shipping charged and your item cost, then add the final value fee, fixed fee and promoted listing rate. See total fees, estimated profit and profit margin for one sale. Change the rates to match your eBay category and seller level.",
    category: "Calculators",
    icon: "ReceiptText",
    keywords: ["ebay fees", "ebay profit", "final value fee", "seller fees", "ebay calculator"],
    status: "new",
  },
  {
    slug: "inventory-management-calculator",
    name: "Inventory Management Calculator",
    description: "Track stock levels, reorder points, and inventory value.",
    about:
      "Keep a simple stock list in your browser. Add items with on-hand units, unit cost, daily sales, lead time and safety stock days. The tool shows the reorder point, days left, suggested order and stock value for each item, totals at the top, and a CSV export. Rows save in this browser only.",
    category: "Calculators",
    icon: "Boxes",
    keywords: ["inventory tracker", "reorder point", "stock level", "inventory value", "safety stock"],
    status: "new",
  },
  {
    slug: "sku-generator",
    name: "SKU Generator",
    description: "Automatically generate product SKU numbers.",
    about:
      "Make SKU codes in a consistent pattern from a prefix, category, colour, size and running number. Pick the separator, the number of digits and how many to create. Copy the list or download it as a CSV file.",
    category: "Generators",
    icon: "Hash",
    keywords: ["sku generator", "product code", "item number", "sku number", "inventory code"],
    status: "new",
  },
  {
    slug: "barcode-generator",
    name: "Barcode Generator",
    description: "Generate printable product barcodes.",
    about:
      "Create an EAN-13, UPC-A or Code 39 barcode and print it or download it as an SVG file. EAN-13 and UPC-A add the check digit for you when you enter 12 or 11 digits. Change the bar thickness and height, and check the preview before you print.",
    category: "Generators",
    icon: "Barcode",
    keywords: ["barcode generator", "ean-13", "upc-a", "code 39", "product barcode", "print barcode"],
    popular: true,
    status: "new",
  },
  {
    slug: "age-calculator",
    name: "Age Calculator",
    description: "Calculate exact age in years, months, and days.",
    about:
      "Enter a date of birth and an optional age date. See the exact age in years, months and days, plus the totals in months, weeks, days and hours. The tool also shows how many days remain until the next birthday and the weekday it falls on. All date math runs in your browser.",
    category: "Calculators",
    icon: "CalendarDays",
    keywords: ["age calculator", "date of birth", "exact age", "how old am i", "next birthday"],
    status: "new",
  },
  {
    slug: "date-difference-calculator",
    name: "Date Difference Calculator",
    description: "Calculate the days between two dates.",
    about:
      "Pick a start date and an end date to see the number of days between them. The result also shows the span in weeks and days, the calendar years, months and days, and the count of weekdays. The order of the dates does not change the answer.",
    category: "Calculators",
    icon: "CalendarRange",
    keywords: ["date difference", "days between dates", "date duration", "count days", "weekdays between"],
    status: "new",
  },
  {
    slug: "time-calculator",
    name: "Time Calculator",
    description: "Add, subtract, and convert hours and minutes.",
    about:
      "Add or subtract a list of durations typed as hours and minutes, hours:minutes or minutes. See the result as a clock time, hours and minutes, decimal hours and total minutes. A second panel converts hours and minutes into minutes, decimal hours and seconds.",
    category: "Calculators",
    icon: "Clock",
    keywords: ["time calculator", "add hours", "subtract time", "hours and minutes", "duration converter"],
    status: "new",
  },
  {
    slug: "discount-calculator",
    name: "Discount Calculator",
    description: "Calculate sale prices and savings.",
    about:
      "Enter a price and a discount percent to see the sale price and the amount you save. Add a second discount and sales tax to see the effective discount and the total at checkout. Two discounts stack one after the other.",
    category: "Calculators",
    icon: "Tag",
    keywords: ["discount calculator", "sale price", "percent off", "savings", "double discount"],
    status: "new",
  },
  {
    slug: "tip-calculator",
    name: "Tip Calculator",
    description: "Split restaurant bills and calculate tips.",
    about:
      "Enter the bill, the tip percent and the number of people. See the tip, the total, the tip per person and each person's share. Turn on round up to lift each share to a whole dollar.",
    category: "Calculators",
    icon: "Wallet",
    keywords: ["tip calculator", "split bill", "gratuity", "restaurant bill", "tip per person"],
    status: "new",
  },
  {
    slug: "loan-payment-calculator",
    name: "Loan Payment Calculator",
    description: "Calculate monthly loan payments.",
    about:
      "Enter the loan amount, the annual interest rate and the term in years. See the monthly payment, total paid, total interest and the number of payments for a fixed-rate loan. A 0% rate splits the amount into equal payments.",
    category: "Calculators",
    icon: "Landmark",
    keywords: ["loan calculator", "monthly payment", "loan interest", "personal loan", "car loan"],
    status: "new",
  },
  {
    slug: "mortgage-calculator",
    name: "Mortgage Calculator",
    description: "Estimate monthly mortgage payments.",
    about:
      "Enter the home price, down payment, interest rate and term. See the full monthly payment with principal and interest, property tax, home insurance, HOA and PMI. The tool also shows the loan amount, loan-to-value, total interest and total cost over the term.",
    category: "Calculators",
    icon: "Home",
    keywords: ["mortgage calculator", "home loan", "monthly payment", "down payment", "pmi"],
    popular: true,
    status: "new",
  },
  {
    slug: "compound-interest-calculator",
    name: "Compound Interest Calculator",
    description: "Calculate investment growth over time.",
    about:
      "Start with an amount, an annual rate and a number of years. Pick how often interest compounds and add an optional monthly contribution. See the final balance, total paid in, interest earned, the effective yearly rate and a year-by-year growth table.",
    category: "Calculators",
    icon: "TrendingUp",
    keywords: ["compound interest", "investment growth", "savings growth", "interest calculator", "future value"],
    status: "new",
  },
  {
    slug: "background-remover",
    name: "Background Remover",
    description: "Remove backgrounds from uploaded images.",
    about:
      "Choose an image and the tool clears the background that touches the edges. It reads the background color from the corners and removes connected pixels that are close to it. Move the tolerance slider to clean more or less, and turn on soft edges for a smoother outline. Download the result as a transparent PNG. The image stays on your device.",
    category: "Images",
    icon: "Eraser",
    keywords: ["background remover", "remove background", "transparent png", "cut out image", "erase background"],
    popular: true,
    status: "new",
  },
  {
    slug: "image-format-converter",
    name: "Image Format Converter",
    description: "Convert JPG, PNG, WebP, and other formats.",
    about:
      "Upload a JPG, PNG, WebP, GIF, BMP, AVIF or SVG image and save it as PNG, JPG or WebP. Set the quality for JPG and WebP, and pick a fill color when a transparent image becomes a JPG. See the old and new file sizes side by side. Everything runs in your browser.",
    category: "Converters",
    icon: "Repeat",
    keywords: ["image converter", "jpg to png", "png to webp", "convert image", "image format"],
    status: "new",
  },
  {
    slug: "profile-picture-generator",
    name: "Profile Picture Generator",
    description: "Create clean profile pictures from a photo or initials.",
    about:
      "Make a profile picture for a social account, a team page or a message app. Use a photo with zoom and position controls, or use your initials on a solid color. Pick a circle, rounded or square shape and an export size of 256, 512 or 1024 pixels. Download a transparent PNG. Photos stay on your device.",
    category: "Images",
    icon: "Camera",
    keywords: ["profile picture", "avatar maker", "profile photo", "initials avatar", "round profile picture"],
    status: "new",
  },
  {
    slug: "social-media-image-maker",
    name: "Social Media Image Maker",
    description: "Create graphics for Facebook, Instagram, and other platforms.",
    about:
      "Pick a platform size for a Facebook post, Instagram post or story, X post, LinkedIn post, YouTube thumbnail or Pinterest pin. Add a headline, a subline and a handle. Choose a theme preset or set your own colors, a gradient background and the text alignment. The text wraps and shrinks to fit, then you download a PNG at the full size.",
    category: "Generators",
    icon: "Share2",
    keywords: ["social media image", "instagram post maker", "facebook post", "youtube thumbnail", "social graphic"],
    status: "new",
  },
  {
    slug: "logo-generator",
    name: "Logo Generator",
    description: "Create simple business logos.",
    about:
      "Type a business name and an optional tagline. Pick a color palette, a mark such as an initials badge, ring or diamond, a font style and a layout. The logo is drawn in your browser and downloads as a 1024 by 1024 PNG with an optional transparent background.",
    category: "Generators",
    icon: "PenTool",
    keywords: ["logo generator", "logo maker", "business logo", "wordmark", "brand logo"],
    popular: true,
    status: "new",
  },
  {
    slug: "favicon-generator",
    name: "Favicon Generator",
    description: "Generate website icons.",
    about:
      "Turn a letter, initials or an uploaded image into a full set of website icons. Pick a background color and a shape, then preview the icon at every size. Download favicon.ico with 16, 32 and 48 pixel versions, plus PNG files for 16, 32, 180, 192 and 512 pixels. Copy the HTML link tags for the head of your site.",
    category: "Generators",
    icon: "Globe",
    keywords: ["favicon generator", "website icon", "apple touch icon", "favicon ico", "site icon"],
    status: "new",
  },
  {
    slug: "color-palette-generator",
    name: "Color Palette Generator",
    description: "Generate matching color combinations.",
    about:
      "Pick a base color and a harmony rule to get a matching palette. Choose complementary, analogous, triadic, split complementary, tetradic or monochrome, and see a light-to-dark ramp of the base color. Copy any color or the full set as CSS variables. Color names stay in hex for easy use in any design tool.",
    category: "Generators",
    icon: "SwatchBook",
    keywords: ["color palette", "palette generator", "complementary colors", "color scheme", "hex palette"],
    status: "new",
  },
  {
    slug: "grammar-checker",
    name: "Grammar Checker",
    description: "Find grammar and spelling mistakes in your text.",
    about:
      "Paste a text to find common spelling errors, repeated words, wrong articles, spacing mistakes and missing capital letters or periods. Each issue shows the fix, and one click applies all fixes. The checker runs in your browser and explains each problem in plain words.",
    category: "Text",
    icon: "SpellCheck",
    keywords: ["grammar checker", "spelling check", "proofread", "mistakes", "punctuation"],
    status: "new",
  },
  {
    slug: "text-summarizer",
    name: "Text Summarizer",
    description: "Condense long articles and documents into key sentences.",
    about:
      "Paste an article or document and get a shorter summary with the most important sentences, in their original order. Choose a short, medium or long summary and see how many words you saved. The text stays in your browser.",
    category: "Text",
    icon: "FileText",
    keywords: ["summarizer", "summary generator", "shorten text", "key points", "tldr"],
    status: "new",
  },
  {
    slug: "paraphrasing-tool",
    name: "Paraphrasing Tool",
    description: "Rewrite text in different words and styles.",
    about:
      "Rewrite a sentence or paragraph in a standard, formal, simple or creative style. The tool swaps words and phrases for others with a similar meaning, and the Rewrite button gives another version. Review the result before you use it.",
    category: "Text",
    icon: "Shuffle",
    keywords: ["paraphrase", "rewrite text", "reword", "synonyms", "rephrase"],
    status: "new",
  },
  {
    slug: "email-generator",
    name: "Email Generator",
    description: "Create professional emails from a purpose and key points.",
    about:
      "Draft a clear email for an inquiry, follow-up, meeting request, sales pitch, job application, apology, thank-you note or reminder. Pick a tone, add the recipient and your key points, and get a subject line and full message you can edit and copy.",
    category: "Text",
    icon: "Mail",
    keywords: ["email generator", "email template", "write an email", "follow up", "meeting request"],
    status: "new",
  },
  {
    slug: "business-name-generator",
    name: "Business Name Generator",
    description: "Generate company and brand name ideas from keywords.",
    about:
      "Enter keywords or your industry and choose a style to get company and brand name ideas. Pick from modern, classic, playful, minimal or compound names, copy the ones you like, and press More names for a fresh list. Always check that a name and domain are free before you use them.",
    category: "Generators",
    icon: "Briefcase",
    keywords: ["business name", "company name", "brand name", "name ideas", "startup names"],
    status: "new",
  },
  {
    slug: "slogan-generator",
    name: "Slogan Generator",
    description: "Create catchy marketing slogans for your brand.",
    about:
      "Add your brand name and a main keyword, then pick a professional, playful, bold or luxury tone. The generator gives you a list of short marketing slogans to choose from. Copy one slogan or the full list, and press More slogans for new ideas.",
    category: "Generators",
    icon: "Megaphone",
    keywords: ["slogan generator", "tagline", "catchphrase", "marketing slogan", "brand slogan"],
    status: "new",
  },
  {
    slug: "html-formatter",
    name: "HTML Formatter",
    description: "Clean up and format HTML code with clear indentation.",
    about:
      "Paste messy HTML and get clean, indented code. Attributes are tidied, inline elements stay on one line and the contents of script, style, pre and textarea stay as written. Choose 2 or 4 space indentation and copy the result. The code stays in your browser.",
    category: "Developer",
    icon: "FileCode",
    keywords: ["html formatter", "html beautifier", "format html", "pretty print html", "indent html"],
    status: "new",
  },
  {
    slug: "css-minifier",
    name: "CSS Minifier",
    description: "Compress CSS files and remove comments and extra spaces.",
    about:
      "Paste CSS to remove comments, extra spaces and the last semicolon in each block. Values inside quotes and the spaces in calc() are kept, so the styles still work. See how many bytes you saved and copy the smaller CSS. The code stays in your browser.",
    category: "Developer",
    icon: "Minimize2",
    keywords: ["css minifier", "compress css", "minify css", "css optimizer", "smaller css"],
    status: "new",
  },
  {
    slug: "javascript-minifier",
    name: "JavaScript Minifier",
    description: "Compress JavaScript by removing comments and extra spaces.",
    about:
      "Paste JavaScript to remove comments and extra spaces. Strings, template literals and regular expressions are kept as written, and line breaks stay where they affect how the code runs. See how many bytes you saved and copy the smaller file. Test the output before you publish it. The code stays in your browser.",
    category: "Developer",
    icon: "Code",
    keywords: ["javascript minifier", "minify js", "compress javascript", "js optimizer", "smaller js"],
    status: "new",
  },
  {
    slug: "html-color-picker",
    name: "HTML Color Picker",
    description: "Pick a color and get HEX, RGB and HSL values for HTML and CSS.",
    about:
      "Choose a color with the picker or type a hex code, then copy the HEX, RGB or HSL value into your HTML or CSS. A sample block shows how text reads on the color, and every code updates at once. The tool runs in your browser.",
    category: "Developer",
    icon: "Pipette",
    keywords: ["html color picker", "color picker", "hex color", "rgb color", "color code"],
    status: "new",
  },
  {
    slug: "meta-tag-generator",
    name: "Meta Tag Generator",
    description: "Generate SEO meta tags, Open Graph tags and social card tags for a page.",
    about:
      "Add a page title, description, keywords, author and URLs to build the meta tags for a page. The tool writes the title, description, canonical link, Open Graph tags for social shares and social card tags. Character counts help keep the title and description short, and one click copies all the tags.",
    category: "Developer",
    icon: "Globe",
    keywords: ["meta tag generator", "seo tags", "open graph", "og tags", "description tag"],
    status: "new",
  },
  {
    slug: "robots-txt-generator",
    name: "Robots.txt Generator",
    description: "Create a robots.txt file for your website.",
    about:
      "Build a robots.txt file in a few clicks. Allow all crawlers, block all crawlers or list the paths to allow and block. Add an optional sitemap address and crawl delay, then copy the text and save it as robots.txt in the top folder of your site.",
    category: "Developer",
    icon: "Bot",
    keywords: ["robots.txt generator", "robots.txt", "crawler rules", "disallow", "seo"],
    status: "new",
  },
  {
    slug: "sitemap-generator",
    name: "Sitemap Generator",
    description: "Generate an XML sitemap from your page URLs.",
    about:
      "Paste your page URLs, one per line, to build an XML sitemap. Add an optional last modified date, change frequency and priority for the set. Lines that are not full http or https addresses are skipped and shown to you. Copy the XML and save it as sitemap.xml on your site.",
    category: "Developer",
    icon: "ListTree",
    keywords: ["sitemap generator", "xml sitemap", "sitemap.xml", "seo", "search engine"],
    status: "new",
  },
  {
    slug: "sales-tax-calculator",
    name: "Sales Tax Calculator",
    description: "Calculate sales tax by rate and see the total price.",
    about:
      "Enter a price, a sales tax rate and an optional quantity. See the tax and the total with tax added. Switch to tax included to pull the tax out of a price that already has it. The calculator runs in your browser.",
    category: "Calculators",
    icon: "ReceiptText",
    keywords: ["sales tax calculator", "tax rate", "sales tax", "tax included", "price with tax"],
    status: "new",
  },
  {
    slug: "paycheck-calculator",
    name: "Paycheck Calculator",
    description: "Estimate take-home pay from gross pay and tax rates.",
    about:
      "Enter your gross pay for one pay period, how often you are paid, your federal and state tax rates and any pre-tax deduction. The calculator shows estimated federal and state tax, Social Security, Medicare, net take-home pay and your yearly totals. This is an estimate only, not tax advice.",
    category: "Calculators",
    icon: "Wallet",
    keywords: ["paycheck calculator", "take home pay", "net pay", "paycheck tax", "salary after tax"],
    status: "new",
  },
  {
    slug: "hourly-to-salary-calculator",
    name: "Hourly to Salary Calculator",
    description: "Convert an hourly wage into an annual salary.",
    about:
      "Enter an hourly rate, the hours you work each week and the paid weeks in a year. See the yearly salary plus the monthly, twice-a-month, every-two-weeks, weekly and daily amounts. Useful for job offers and pay comparisons.",
    category: "Calculators",
    icon: "Clock",
    keywords: ["hourly to salary", "hourly wage", "annual salary", "salary calculator", "hourly pay"],
    popular: true,
    status: "new",
  },
  {
    slug: "business-picker-quiz",
    name: "Business Picker Quiz + Startup Cost Calculator",
    description:
      "Answer 8 questions to get a ranked business pick, a startup cost estimate, a 7-day plan and a first-client message.",
    about:
      "Answer eight short questions about your skill, time, budget, the people you want to help and the kind of offer you like. The tool ranks 14 beginner-friendly business ideas, then shows a startup cost estimate you can edit line by line, the sales you need to cover it, a 7-day starter plan and a first-client message. Press Load first example to see a full worked pick for side hustles for beginners. Your answers stay in your browser. Copy the plan, share a link with your answers or print the page.",
    category: "Calculators",
    icon: "Calculator",
    keywords: [
      "business picker quiz",
      "side hustle quiz",
      "business idea quiz",
      "startup cost calculator",
      "startup cost estimate",
      "business picker",
      "side hustle ideas",
    ],
    status: "new",
  },
  {
    slug: "budget-planner",
    name: "Budget Planner",
    description: "Plan a monthly budget and see what is left to save.",
    about:
      "Add your monthly income and your expenses, such as housing, food, transport and bills. The planner shows the total spent, the share of income for each item, the savings rate and the amount left over. Add or remove rows to fit your own spending.",
    category: "Calculators",
    icon: "NotebookPen",
    keywords: ["budget planner", "monthly budget", "budget calculator", "spending plan", "savings rate"],
    status: "new",
  },
  {
    slug: "debt-payoff-calculator",
    name: "Debt Payoff Calculator",
    description: "Compare debt payoff plans and see the interest you save.",
    about:
      "List each debt with its balance, interest rate and minimum payment, then add any extra monthly payment. The tool compares two plans: avalanche, which pays the highest interest rate first, and snowball, which pays the smallest balance first. See how long each plan takes, the total interest you pay and the order the debts are cleared.",
    category: "Calculators",
    icon: "CreditCard",
    keywords: ["debt payoff calculator", "debt snowball", "debt avalanche", "credit card payoff", "debt plan"],
    status: "new",
  },
  {
    slug: "break-even-calculator",
    name: "Break-Even Calculator",
    description: "Find how many units you must sell to cover your costs.",
    about:
      "Enter your fixed costs, the price per unit and the cost to make each unit. See the contribution margin per unit, the break-even number of units and the sales needed to get there. The break-even count rounds up so you know the first unit that turns a profit.",
    category: "Calculators",
    icon: "Scale",
    keywords: ["break even calculator", "break-even point", "contribution margin", "how many units to sell", "fixed costs"],
    status: "new",
  },
  {
    slug: "rental-property-calculator",
    name: "Rental Property Calculator",
    description: "Calculate rental income, expenses and monthly cash flow.",
    about:
      "Enter the monthly rent and any other income, then add vacancy, management and maintenance percentages and your mortgage, property tax, insurance and HOA costs. See the monthly and yearly cash flow, operating costs, net operating income and a full breakdown of income and expenses.",
    category: "Calculators",
    icon: "Home",
    keywords: ["rental property calculator", "rental income", "cash flow", "landlord calculator", "net operating income"],
    status: "new",
  },
  {
    slug: "currency-converter",
    name: "Currency Converter",
    description: "Convert amounts between 24 major currencies.",
    about:
      "Choose two currencies and enter an amount to convert it. The tool starts with built-in reference rates for estimates, then you can press Update live rates to load daily rates from Frankfurter. It shows the exchange rate in both directions and a swap button to flip the currencies. Rates are for information only.",
    category: "Converters",
    icon: "ArrowLeftRight",
    keywords: ["currency converter", "exchange rate", "convert currency", "usd to eur", "money converter"],
    status: "new",
  },
  {
    slug: "subscription-cost-calculator",
    name: "Subscription Cost Calculator",
    description: "Add up monthly and yearly costs for your subscriptions.",
    about:
      "List your subscriptions with the price and billing cycle: weekly, monthly, every three months or yearly. The calculator converts each one to a monthly and yearly cost, then shows the totals so you can see what you spend on subscriptions in a year.",
    category: "Calculators",
    icon: "Repeat",
    keywords: ["subscription cost calculator", "subscription tracker", "monthly subscriptions", "yearly cost", "recurring expenses"],
    status: "new",
  },
  {
    slug: "todo-list-creator",
    name: "To-Do List Creator",
    description: "Create a to-do list with priorities, tick tasks off and save it in your browser.",
    about:
      "Write a task, pick a priority from high to low, and press Add task. Tick a task to mark it done, filter the list by all, active or done tasks, and delete tasks you no longer need. Open tasks show first, with high priority at the top. Copy the list as text or clear completed tasks. Your list is saved in this browser and is never uploaded.",
    category: "Planner",
    icon: "ListTodo",
    keywords: ["to-do list creator", "to do list maker", "task list", "online to do list", "daily tasks"],
    status: "new",
  },
  {
    slug: "project-timeline-generator",
    name: "Project Timeline Generator",
    description: "Build a project schedule with start dates, end dates and a simple chart.",
    about:
      "Enter the project start date and a list of tasks with the days each one needs. The tool lays the tasks out in order and gives each one a start date and an end date. Turn on Skip weekends to schedule only on working days. See the full timeline as a simple bar chart, copy the schedule as text or download it as a CSV file for a spreadsheet. All dates are worked out in your browser.",
    category: "Planner",
    icon: "GanttChart",
    keywords: ["project timeline", "timeline generator", "project schedule", "gantt chart maker", "project plan"],
    status: "new",
  },
  {
    slug: "meeting-agenda-generator",
    name: "Meeting Agenda Generator",
    description: "Create a timed meeting agenda with topics, times and a text copy.",
    about:
      "Fill in the meeting title, date, start time and length, then add each topic with the minutes it needs. The tool works out a start and end time for every topic and warns you if the agenda runs longer than the meeting. Add the location and attendees if you want them on the copy. Copy the finished agenda as plain text for an email or a document. Everything runs in your browser.",
    category: "Planner",
    icon: "CalendarClock",
    keywords: ["meeting agenda", "agenda generator", "agenda template", "meeting schedule", "meeting planner"],
    status: "new",
  },
  {
    slug: "daily-planner",
    name: "Daily Planner",
    description: "Plan your day with a simple list of timed activities.",
    about:
      "Pick a date and add each activity with a start time. The planner sorts your day by time, lets you tick off finished items and shows how many activities you have done. Copy the plan as text for a message or a note. Your plan is saved in this browser only.",
    category: "Planner",
    icon: "NotebookPen",
    keywords: ["daily planner", "day planner", "daily schedule", "time blocking", "plan my day"],
    status: "new",
  },
  {
    slug: "daily-habit-tracker",
    name: "Habit Tracker",
    description: "Track daily habits and weekly goals on a simple Mon to Sun grid.",
    about:
      "Add the habits you want to build and a weekly goal for each one. Tick each day you keep the habit, from Monday to Sunday. The tracker shows your progress for every habit and totals for each day. Your habits and ticks are saved in this browser and never leave your device.",
    category: "Planner",
    icon: "CircleCheckBig",
    keywords: ["habit tracker", "daily habit tracker", "habit log", "weekly habits", "goal tracker"],
    status: "new",
  },
  {
    slug: "pomodoro-timer",
    name: "Pomodoro Timer",
    description: "Focus in 25-minute blocks with short and long breaks.",
    about:
      "Start a focus block and the timer counts down. When it ends, the timer moves to a short break, and after a set number of rounds it gives you a longer break. You can also switch modes by hand, skip a block or reset the timer. Change the length of focus blocks, breaks and rounds, and turn on auto-start if you want the next block to begin on its own. A short beep plays when a block ends. All settings stay in the page.",
    category: "Planner",
    icon: "Timer",
    keywords: ["pomodoro timer", "focus timer", "study timer", "work timer", "break timer"],
    popular: true,
    status: "new",
  },
  {
    slug: "random-decision-maker",
    name: "Random Decision Maker",
    description: "Pick a random choice from your list of options.",
    about:
      "Type or paste your options, one per line. Press the button and the tool picks one at random. Pick again, remove the chosen option if you want to narrow the list, and see your recent picks. Useful for lunch, chores, games and small tie-breakers.",
    category: "Generators",
    icon: "Dices",
    keywords: ["random decision maker", "random picker", "pick one", "choose for me", "random choice"],
    status: "new",
  },
  {
    slug: "checklist-generator",
    name: "Checklist Generator",
    description: "Start from a template, edit the items and tick off your checklist.",
    about:
      "Pick a template such as travel packing, a grocery run, moving house or an event plan, then edit the list to fit your needs. Add your own items, tick off finished ones and watch the progress bar fill. Copy the checklist as plain text to share.",
    category: "Generators",
    icon: "ListChecks",
    keywords: ["checklist generator", "checklist maker", "checklist template", "packing checklist", "custom checklist"],
    status: "new",
  },
  {
    slug: "password-manager",
    name: "Password Manager",
    description: "Keep your logins in an encrypted vault in your browser.",
    about:
      "Save websites, usernames and passwords in a vault that is encrypted with your master password. The vault uses AES-GCM encryption with a key made from your master password by PBKDF2, and it is saved only in this browser. Unlock it to add, search, reveal, copy or delete entries, then lock it again. The tool can also make a strong random password for each new login. There is no password reset: if you forget the master password, the vault cannot be opened. The vault does not sync to other devices, and clearing browser data removes it.",
    category: "Security",
    icon: "Vault",
    keywords: ["password manager", "password vault", "encrypted passwords", "login manager", "store passwords"],
    status: "new",
  },
  {
    slug: "file-renaming-tool",
    name: "File Renaming Tool",
    description: "Rename many files at once with rules and download them as a ZIP.",
    about:
      "Choose a batch of files, then set the naming rules: a prefix, a suffix, find and replace text, letter case, and an optional number with start value and digits. The preview shows every old name and its new name before you save anything, and marks names that would clash. Press Download ZIP to get copies of your files with the new names. Your files stay on your device and are never uploaded.",
    category: "Converters",
    icon: "FilePen",
    keywords: ["file renamer", "batch rename", "rename files online", "file renaming tool", "bulk rename"],
    status: "new",
  },
  {
    slug: "random-number-generator",
    name: "Random Number Generator",
    description: "Generate random numbers in any range, with or without repeats.",
    about:
      "Choose the lowest and highest number, how many numbers you need and whether repeats are allowed. Turn on sorting to list the numbers from low to high or high to low. The numbers come from the browser's built-in random number generator, so nothing is sent to a server. Use it for games, draws, raffles and quick sampling.",
    category: "Generators",
    icon: "Hash",
    keywords: ["random number generator", "random numbers", "number picker", "raffle numbers", "rng"],
    status: "new",
  },
  {
    slug: "random-name-picker",
    name: "Random Name Picker",
    description: "Pick a random winner from a list of names.",
    about:
      "Type or paste names, one per line, and press Pick a name. Each name has the same chance. Turn on Remove each winner from the list to draw several winners in a row without repeats, and see your recent picks below. Duplicate lines are removed. Useful for classrooms, giveaways, chores and team games.",
    category: "Generators",
    icon: "Shuffle",
    keywords: ["random name picker", "random picker", "name draw", "pick a winner", "raffle picker"],
    status: "new",
  },
  {
    slug: "trivia-quiz-generator",
    name: "Trivia Quiz Generator",
    description: "Write trivia questions, play your quiz and see the score.",
    about:
      "Add questions with up to four answer choices and mark the correct answer for each one. Press Start quiz to play in your browser: pick an answer, see at once if it is right, and get a final score with a full answer review. Copy the quiz and its answer key as text to share. Only complete questions are used.",
    category: "Generators",
    icon: "Brain",
    keywords: ["trivia quiz generator", "quiz maker", "trivia questions", "multiple choice quiz", "quiz creator"],
    status: "new",
  },
  {
    slug: "personality-quiz-creator",
    name: "Personality Quiz Creator",
    description: "Build a two-result personality quiz, play it and see the result.",
    about:
      "Give your quiz a title, name the two possible results and add questions where each one has two choices. Press Start quiz to play in your browser: every answer counts toward one of the two results, and the side with more answers wins. Ties go to the first result. Copy the quiz as text to share it with friends.",
    category: "Generators",
    icon: "Sparkles",
    keywords: ["personality quiz creator", "personality quiz maker", "quiz builder", "fun quiz", "which one are you"],
    status: "new",
  },
  {
    slug: "would-you-rather-generator",
    name: "Would You Rather Generator",
    description: "Generate random would-you-rather questions for any group.",
    about:
      "Pick how many questions you need and press Generate questions. Each question shows two choices with an OR between them, drawn at random from a built-in bank of fun dilemmas. Generate a new set as often as you like, or copy the questions as text for a game night, a classroom or a chat.",
    category: "Generators",
    icon: "ArrowLeftRight",
    keywords: ["would you rather generator", "would you rather questions", "this or that", "dilemma questions", "party questions"],
    status: "new",
  },
  {
    slug: "lottery-number-generator",
    name: "Lottery Number Generator",
    description: "Generate random lottery number lines with bonus numbers.",
    about:
      "Pick a game, choose how many lines you want and press Generate numbers. Every line has different main numbers and its own bonus numbers. Choose Custom to set your own count and number range. For fun only: every draw is random, and no tool can predict lottery results.",
    category: "Generators",
    icon: "Ticket",
    keywords: ["lottery number generator", "lottery numbers", "lucky numbers", "lotto generator", "random lottery pick"],
    status: "new",
  },
  {
    slug: "dice-roller",
    name: "Dice Roller",
    description: "Roll d4, d6, d8, d10, d12, d20 or d100 dice online.",
    about:
      "Pick a die type, set how many dice to roll and add a modifier if your game needs one. The roller shows each die, the total and the sum with the modifier, and keeps your last five rolls. Useful for tabletop games, board games and quick decisions.",
    category: "Generators",
    icon: "Dices",
    keywords: ["dice roller", "roll dice", "d20", "dice simulator", "virtual dice"],
    popular: true,
    status: "new",
  },
  {
    slug: "paint-calculator",
    name: "Paint Calculator",
    description: "Estimate how much paint a room needs, with coats, doors, windows and can sizes.",
    about:
      "Enter the room length, width and wall height, then set the number of coats, doors and windows, paint coverage and waste. The calculator works out the wall area, the paintable area, the litres you need and how many cans to buy, with an optional cost. Values follow the unit you pick, and everything is worked out in your browser.",
    category: "Calculators",
    icon: "Paintbrush",
    keywords: ["paint calculator", "how much paint", "paint coverage", "wall paint", "room painting"],
    status: "new",
  },
  {
    slug: "flooring-calculator",
    name: "Flooring Calculator",
    description: "Calculate flooring area, packs and cost for a room, with waste.",
    about:
      "Enter the room length and width, the waste allowance and the coverage of one pack of flooring. The calculator shows the room area, the area with waste, the number of packs to buy and the extra area left from the last pack. Add a price per pack to see the cost. Works for laminate, vinyl, wood and carpet tiles.",
    category: "Calculators",
    icon: "Layers",
    keywords: ["flooring calculator", "floor area", "laminate calculator", "vinyl flooring", "flooring packs"],
    status: "new",
  },
  {
    slug: "tile-calculator",
    name: "Tile Calculator",
    description: "Calculate tiles, boxes and cost for a floor or wall, with grout and waste.",
    about:
      "Enter the room length and width, the tile width and height, the grout gap and the waste allowance. The calculator adds the grout to the tile size, then shows how many tiles and boxes to buy and the cost. Use it for floors, splashbacks and bathroom walls.",
    category: "Calculators",
    icon: "Grid3x3",
    keywords: ["tile calculator", "tiles needed", "tile boxes", "grout", "bathroom tiles"],
    status: "new",
  },
  {
    slug: "concrete-calculator",
    name: "Concrete Calculator",
    description: "Estimate concrete volume and bags for a slab.",
    about:
      "Enter the slab length, width and thickness, plus a waste allowance and the yield of one bag of concrete mix. The calculator shows the volume in cubic metres, cubic yards and cubic feet, the number of bags to buy and the cost. Use it for paths, patios, shed bases and fence posts.",
    category: "Calculators",
    icon: "Blocks",
    keywords: ["concrete calculator", "concrete volume", "concrete bags", "slab calculator", "concrete slab"],
    status: "new",
  },
  {
    slug: "mulch-calculator",
    name: "Mulch Calculator",
    description: "Calculate mulch volume and bags for garden beds.",
    about:
      "Enter the bed length, width and depth, and the size of one bag of mulch. The calculator shows the bed area, the volume in cubic metres and litres, the number of bags to buy and an optional cost. A depth of 5 to 8 cm is usual for most beds.",
    category: "Calculators",
    icon: "Leaf",
    keywords: ["mulch calculator", "mulch volume", "mulch bags", "garden beds", "landscaping mulch"],
    status: "new",
  },
  {
    slug: "room-layout-planner",
    name: "Room Layout Planner",
    description: "Arrange furniture in a room to scale and check the free floor area.",
    about:
      "Set the room width and depth, then add furniture from a list of common pieces. Drag items to move them, rotate them by 90 degrees and delete them. The planner snaps items to a 0.1 m grid, keeps them inside the room, marks any overlapping items and shows the floor area used and free. Your work stays in this page; nothing is uploaded.",
    category: "Planner",
    icon: "Armchair",
    keywords: ["room layout planner", "room planner", "furniture planner", "floor plan", "room design"],
    status: "new",
  },
  {
    slug: "moving-cost-calculator",
    name: "Moving Cost Calculator",
    description: "Estimate what a home move will cost, with a low and high range.",
    about:
      "Enter the moving distance, the size of your home, and extras like packing help, stairs and a piano. The calculator gives a low and high estimate with a clear breakdown: transport, labour, packing materials and extra fees. The rates are rough US averages, so compare local quotes before you book.",
    category: "Calculators",
    icon: "Truck",
    keywords: ["moving cost calculator", "moving estimate", "moving company cost", "relocation cost", "movers"],
    status: "new",
  },
  {
    slug: "home-renovation-calculator",
    name: "Home Renovation Calculator",
    description: "Estimate a renovation budget by project and quality level.",
    about:
      "Pick the projects you plan to do, add a quantity for each one and choose a budget, mid-range or premium quality level. The calculator shows a low and high cost per project, a contingency amount and a total range. Costs are rough US averages for planning only.",
    category: "Calculators",
    icon: "Hammer",
    keywords: ["home renovation calculator", "renovation cost", "remodel budget", "home improvement estimate", "renovation estimator"],
    status: "new",
  },
  {
    slug: "garden-planner",
    name: "Garden Planner",
    description: "Plan garden beds on a grid and see a month-by-month planting schedule.",
    about:
      "Pick a plant and click or drag on the bed grid to place it. Each cell is about 30 cm. The planner counts the plants you placed, shows the cells used and free, and builds a 12-month calendar for sowing, planting out and harvest. Plant months are a guide for a mild Northern Hemisphere climate; check your local seed packet for exact dates.",
    category: "Planner",
    icon: "Sprout",
    keywords: ["garden planner", "garden layout", "planting schedule", "vegetable garden", "garden bed planner"],
    status: "new",
  },
  {
    slug: "recipe-converter",
    name: "Recipe Converter",
    description: "Scale a recipe for more or fewer servings and convert cups, grams, ounces and litres.",
    about:
      "Paste your ingredient lines, set the original and new serving counts, and pick metric or US units. The converter scales every quantity, changes cups, tablespoons, ounces and pounds into the unit system you chose, and keeps lines it cannot read as written. Everything runs in your browser.",
    category: "Converters",
    icon: "ChefHat",
    keywords: ["recipe converter", "recipe scaler", "cooking converter", "cups to grams", "serving calculator"],
    status: "new",
  },
  {
    slug: "ai-chatbot-builder",
    name: "AI Chatbot Builder",
    description: "Build a chat widget for your website with keyword answers and an embed code.",
    about:
      "Give your chat widget a name, welcome message, accent colour and a set of questions with keywords and answers. Test the chat on the page, then copy the embed code or download a demo page to add the bubble to your website. Answers use your own keyword rules and a fallback reply; no AI service or account is needed, and all data stays in your browser.",
    category: "Marketing",
    icon: "Bot",
    keywords: ["ai chatbot builder", "chatbot builder", "website chatbot", "chat widget", "faq bot"],
    status: "new",
  },
  {
    slug: "pdf-to-excel-converter",
    name: "PDF to Excel Converter",
    description: "Extract tables from PDFs and download them as Excel or CSV.",
    about:
      "Open a PDF with selectable text and the tool collects the text on each page into rows and columns. Preview the table, mark the first row as a header, then download a real Excel .xlsx file or a CSV. The PDF stays on your device. Scanned PDFs without a text layer need OCR, which this tool does not do.",
    category: "Converters",
    icon: "Table",
    keywords: ["pdf to excel", "pdf to xlsx", "pdf table extract", "pdf to csv", "extract pdf tables"],
    status: "new",
  },
  {
    slug: "resume-builder",
    name: "Resume Builder",
    description: "Build a clean resume and download it as a PDF or copy it as text.",
    about:
      "Fill in your contact details, summary, work experience, education and skills, and watch the resume preview update as you type. Download a tidy one-column PDF or copy the text. Everything stays in your browser, and nothing is sent to a server.",
    category: "Generators",
    icon: "FilePen",
    keywords: ["resume builder", "cv builder", "resume maker", "resume pdf", "free resume"],
    status: "new",
  },
  {
    slug: "business-plan-generator",
    name: "Business Plan Generator",
    description: "Turn your idea into a structured business plan in plain text and Markdown.",
    about:
      "Describe your business idea, customers, pricing, costs and goals, and get a structured plan with ten sections, from executive summary to next steps. The financial section works out a first-year cost estimate, break-even sales and any funding gap from your numbers. Copy the plan or download it as a Markdown file. The plan uses your inputs and simple rules, not an AI service.",
    category: "Generators",
    icon: "Briefcase",
    keywords: ["business plan generator", "business plan template", "startup plan", "business plan maker", "break-even"],
    status: "new",
  },
  {
    slug: "qr-menu-builder",
    name: "QR Menu Builder",
    description: "Create a digital restaurant menu, download it as a web page and make a QR code.",
    about:
      "Add your restaurant name, sections and dishes with prices, and preview the menu as you type. Download a standalone menu page that works on phones, copy a text version, or paste the link where you host the menu to make a QR code as a PNG. Everything runs in your browser.",
    category: "Generators",
    icon: "QrCode",
    keywords: ["qr menu builder", "digital menu", "restaurant menu maker", "qr menu", "online menu"],
    status: "new",
  },
  {
    slug: "youtube-thumbnail-analyzer",
    name: "YouTube Thumbnail Analyzer",
    description: "Check a thumbnail's size, brightness, contrast, colour and busyness before you upload.",
    about:
      "Open a thumbnail image and the tool measures its size and aspect ratio against YouTube's 1280 by 720 guide, then checks brightness, contrast, colour, busyness and file size. Preview the image with a thirds grid and a text-safe guide, read the score and tips, and fix weak spots before you publish. The image is read in your browser and nothing is uploaded.",
    category: "Marketing",
    icon: "Youtube",
    keywords: ["youtube thumbnail analyzer", "thumbnail checker", "thumbnail size", "youtube thumbnail test", "thumbnail contrast"],
    status: "new",
  },
  {
    slug: "seo-keyword-research-tool",
    name: "SEO Keyword Research Tool",
    description: "Generate keyword ideas by intent, filter them and export a CSV.",
    about:
      "Enter a seed keyword and get a list of related search ideas, grouped as informational, commercial, transactional or question keywords. Filter by intent, include or exclude words, and sort the list. You can also paste your own keyword list to clean, de-duplicate and group it. Copy the results or download a CSV for a spreadsheet.",
    category: "Marketing",
    icon: "Search",
    keywords: ["seo keyword research", "keyword tool", "keyword ideas", "keyword generator", "keyword csv"],
    status: "new",
  },
  {
    slug: "website-speed-analyzer",
    name: "Website Speed Analyzer",
    description: "Check a web page's response time, size and blocking scripts with a simple score.",
    about:
      "Enter a page address and the tool fetches the HTML page once from the TryTools server. It reports the status, time to first byte, total download time, page size, compression, caching and the number of scripts, styles, images and frames, then gives a score out of 100 with tips. This is a single-request check, not a full browser render, so use it as a quick guide. Sign in with a free account to run a check.",
    category: "Developer",
    icon: "Gauge",
    keywords: ["website speed analyzer", "page speed test", "website speed test", "ttfb checker", "loading time"],
    processingNote: "Checked on our server",
    signInRequired: true,
    status: "new",
  },
  {
    slug: "productivity-dashboard",
    name: "Productivity Dashboard",
    description: "See your tasks, goals, time and habits for today in one place.",
    about:
      "This dashboard brings your saved work together. It reads your to-do list, daily plan, habit tracker, goals, priority matrix, time entries and weekly time blocks from this browser. It shows your do-first tasks, today's time blocks, goal progress, time tracked this week and habits done today. Use the links to open any tool and edit your data. Nothing is uploaded, and no account is needed.",
    category: "Planner",
    icon: "LayoutGrid",
    keywords: ["productivity dashboard", "daily dashboard", "personal dashboard", "productivity hub", "daily overview"],
    status: "new",
  },
  {
    slug: "goal-tracker",
    name: "Goal Tracker",
    description: "Set goals with steps and target dates, and track your progress.",
    about:
      "Add a goal, a target date and the steps that lead to it. Tick each step as you finish it, and the tracker shows your progress as a bar and a percent. See which goals are due soon or overdue. Pause, finish or reopen a goal, and copy the full list as text. Your goals are saved in this browser only.",
    category: "Planner",
    icon: "TrendingUp",
    keywords: ["goal tracker", "goal setting", "personal goals", "goal progress", "milestone tracker"],
    status: "new",
  },
  {
    slug: "priority-matrix",
    name: "Priority Matrix",
    description: "Sort tasks into four boxes by urgency and importance.",
    about:
      "Write a task and mark it as urgent, important, both or neither. The tool places it in one of four boxes: Do now, Schedule, Delegate and Drop or delay. Tick tasks as done, change a task's urgency or importance to move it, and copy the matrix as text. Everything stays in your browser.",
    category: "Planner",
    icon: "Grid2x2",
    keywords: ["priority matrix", "eisenhower matrix", "urgent important", "task priority", "to do matrix"],
    status: "new",
  },
  {
    slug: "time-tracker",
    name: "Time Tracker & Weekly Time Audit",
    description: "Track where your time goes and see a simple weekly audit.",
    about:
      "Start the timer for a task and pick an area such as deep work, meetings, admin or learning. Stop and save to add the time to today's log, or add an entry by hand. Pick a week to see the total time, the share for each area, a bar for each day and simple tips. Copy the audit as text. Entries are saved in this browser only.",
    category: "Planner",
    icon: "Clock",
    keywords: ["time tracker", "time audit", "weekly time tracking", "time log", "where does my time go"],
    status: "new",
  },
  {
    slug: "time-blocking-planner",
    name: "Time-Blocking Planner",
    description: "Plan your week in time blocks and see each day at a glance.",
    about:
      "Add blocks to Monday to Sunday with a title, start time, end time and area. The planner groups the blocks by day, adds up the planned time, and warns you when two blocks overlap. Tick blocks as done and copy the week as text. Your weekly plan is saved in this browser only.",
    category: "Planner",
    icon: "CalendarRange",
    keywords: ["time blocking planner", "weekly planner", "time blocking", "weekly schedule", "plan my week"],
    status: "new",
  },
  {
    slug: "sales-voice-check",
    name: "Sales Voice Check",
    description: "Find your selling style with 16 short scenarios, then get practical tips for your next calls.",
    about:
      "Answer 16 short customer scenarios and the check scores two habits: empathy (how well you listen and show you care) and assertiveness (how clearly you ask and move things forward). See your style on a four-part chart, with your strengths, what to watch and three practices. Copy or download your result. Everything runs in your browser; there is no login and no AI service.",
    category: "Sales",
    icon: "Ear",
    keywords: ["sales voice check", "selling style quiz", "sales self assessment", "empathy assertiveness", "sales coach"],
    status: "new",
  },
  {
    slug: "sales-conversation-planner",
    name: "Sales Conversation Planner",
    description: "Plan a customer meeting in five stages, with questions, time budgets and a Markdown download.",
    about:
      "Fill in one line for each part of a customer conversation: Launch, Unlock, Align, Defuse and Advance. The planner splits your meeting time across the stages, shows a live preview, and builds a one-page plan you can copy or download as Markdown. A sample plan is ready to edit, and you can clear it and write your own. Nothing is uploaded.",
    category: "Sales",
    icon: "Route",
    keywords: ["sales conversation planner", "sales meeting plan", "discovery questions", "objection plan", "meeting preparation"],
    status: "new",
  },
  {
    slug: "objection-rehearsal",
    name: "Objection Rehearsal",
    description: "Practise a customer objection, get simple rule-based feedback and see a stronger reply.",
    about:
      "Pick an objection: price, timing, fit, a competitor, trust or internal approval. Type your reply as the customer pushes back. The tool checks five habits: do you acknowledge the concern, ask a question, make it open, link your answer to a result, and end with a check or next step? Read the notes and tips, compare with a stronger reply, and move to the next objection. Feedback comes from writing rules, not an AI service, and nothing leaves your browser.",
    category: "Sales",
    icon: "Swords",
    keywords: ["objection handling", "sales role play", "objection practice", "sales training", "objection simulator"],
    status: "new",
  },
  {
    slug: "sales-meeting-review",
    name: "Meeting Mirror",
    description: "Review a customer meeting by stage, get a weekly action plan and scan a transcript.",
    about:
      "Rate 15 short statements about one recent customer meeting, grouped by the five stages: Launch, Unlock, Align, Defuse and Advance. See stage scores, what worked and a short action plan, add your own note, then copy or download the review. Save reviews in your browser to see progress, or switch to the transcript tab to scan a conversation for questions, empathy lines, next-step phrases and the word \"but\". No AI service is used.",
    category: "Sales",
    icon: "ClipboardCheck",
    keywords: ["sales meeting review", "post meeting critique", "call review", "sales self review", "transcript scan"],
    status: "new",
  },
  {
    slug: "customer-clarity-map",
    name: "Customer Clarity Map",
    description: "Turn customer notes into a one-page brief with goals, stakes, research and the next question.",
    about:
      "Write down what you know about one customer: who decides, their goals in their own words, what is at stake for them, where they have already looked, what they found and what is still open. The tool shows how complete the brief is, includes three questions to ask about their research, and builds a one-page Markdown brief for your notes or CRM. Everything stays in your browser.",
    category: "Sales",
    icon: "Map",
    keywords: ["customer clarity map", "customer brief template", "account planning", "sales notes template", "customer research"],
    status: "new",
  },
  {
    slug: "entrepreneur-os",
    name: "The Entrepreneur OS",
    description:
      "Run your small business with a brand brief, 150 AI prompts, 50 templates, custom items, draft review, a 30-day plan, timer, tracker and PDF workbook.",
    about:
      "The Entrepreneur OS is a browser workspace for running a small business with AI. Fill in a brand brief once, then use it to fill 150 practical AI prompts and 50 business templates, or add your own custom prompts and templates. Follow a 30-day implementation plan, time workflows with the built-in timer, log saved time, review AI drafts for words to avoid, missing facts, [VERIFY] marks and risky claims, and save approved assets in an approved library. Keep separate workspaces for each business, save in this browser with optional account sync, download a backup, and export a filled workbook as a PDF, including a white-label option if your kit license allows it. Draft with AI is optional and uses the AI provider key saved on your dashboard; you can also copy prompts into your own AI tool. Check every fact and claim before work goes to customers.",
    category: "Planner",
    icon: "Briefcase",
    keywords: [
      "entrepreneur os",
      "small business ai",
      "business operating system",
      "ai prompts for business",
      "business templates",
      "30 day business plan",
      "workflow time tracker",
      "small business toolkit",
      "business tools",
      "small business tools",
      "ai tools for business",
      "marketing plan",
      "content plan",
      "startup",
      "solopreneur",
      "side hustle",
      "small business owner",
    ],
    status: "new",
  },
  {
    slug: "book-bible-builder",
    name: "Book Bible Builder",
    description:
      "Build each book's characters, world and chapter outline in this browser. Book Studio reads the outline when you write.",
    about:
      "Book Bible Builder keeps the story source for each book in Book Studio. Add characters with a role, traits and look, voice and mannerisms, and goal and change. Write world notes for places, rules, timeline and terms and names. Build the outline from chapter cards with a title, point-of-view character, main place and summary, then move cards up or down to set the order. Book Studio reads this outline and shows the matching point-of-view character beside each chapter draft. It also warns you before you remove a card that already has a draft. Characters, world notes and outline cards save in this browser for each book. Book Bibles belong to books in Book Studio, so create a book there first.",
    category: "Planner",
    icon: "NotebookPen",
    keywords: [
      "book bible",
      "book bible builder",
      "story bible",
      "character bible",
      "world building",
      "book outline",
      "chapter outline",
      "characters",
      "story planner",
      "novel planner",
      "author tools",
    ],
    status: "new",
  },
  {
    slug: "book-studio",
    name: "Book Studio",
    description:
      "Plan and write a book in this browser with chapter drafts, word targets, a whole-book wording check, JSON backup, a Book Bible outline and export to Markdown, text, PDF or EPUB.",
    about:
      "Book Studio is a local-first writing workspace for book projects. Keep a list of books, each with its own title, author, genre, reader and promise. The Outline tab reads the chapter outline from the Book Bible Builder, so the characters, world and chapter cards live in one place. Book Studio adds what belongs to writing: target words and a chapter draft for each outline card, notes, word counts and a Draft or Done status. The chapter editor shows the outline summary, main place and matching point-of-view character from the Book Bible beside your draft. The Wording check tab looks at every chapter with text for repeated words and phrases across the book. Each match links to the chapter text, and you can ignore words or phrases for that book. The Export tab builds a Markdown, plain text, A4 print-ready PDF or EPUB file for the whole book or one chapter in your browser. Your books, chapter text, target words and ignore list save in this browser as you type. Download a backup as a JSON file, including your Book Bibles, and restore it later. Nothing is uploaded.",
    category: "Planner",
    icon: "BookOpen",
    keywords: [
      "book studio",
      "book writing",
      "write a book",
      "novel planner",
      "book outline",
      "chapter writer",
      "chapter outline",
      "book planner",
      "book bible",
      "world building",
      "character bible",
      "author tools",
      "manuscript",
      "word target",
      "writing workspace",
      "wording check",
      "repeated words",
      "repeated phrases",
      "book export",
      "export epub",
      "print pdf",
      "markdown book",
    ],
    status: "new",
  },
  {
    slug: "license-manager",
    name: "Software License Manager",
    description:
      "Admin tool to create apps, issue license keys and manage devices for plugins, Windows software and other programs.",
    about:
      "Software License Manager is a personal admin tool for TryTools. Use it to license the software you build and sell, such as plugins, Windows programs and other software. Add an app for each program, then create license keys for it. Set a plan label, customer details, an expiry date and how many devices one key can use. Connected software calls the licensing API to activate a device, check a key and free a device. The server checks every call, so a key you revoke or a key that expires stops working. Each app has its own app key. The full app key is shown once when you create or replace it, and only a short hint is kept for later. Keys sold through the TryTools marketplace are created automatically when a buyer pays. Only administrators can open this tool. The Connect tab shows the endpoints, the header and a ready JavaScript example.",
    category: "Developer",
    icon: "KeyRound",
    processingNote: "Checked on the TryTools server",
    signInRequired: true,
    adminOnly: true,
    keywords: [
      "software licensing",
      "license key generator",
      "license server",
      "license manager",
      "software license",
      "license api",
      "activate license",
      "app licensing",
      "license key",
      "device activation",
      "license validation",
      "product keys",
    ],
    status: "new",
  },
  {
    slug: "social-media-content-machine",
    name: "Social Media Content Machine",
    description:
      "Plan a year of social posts with 365 editable captions, 155 hooks, 50 visual prompts, a 28-day launch plan and CSV export.",
    about:
      "Browse 365 ready-to-edit social posts grouped by month theme, content pillar, post type, format and platform, with a hook, caption, visual brief, short video script, alt text, call to action and hashtags for each day. Choose your Day 1 start date and every post gets a real date. Open the Brand kit to add your business name, offer, audience, link and hashtags; the tool then replaces placeholders for you. Edit any field, swap in a hook from the 155-line hook library, pick from 50 visual prompts, mark favorites and posted posts, and follow the 28-day launch checklist. The tool also flags leftover tokens and risky claim words before you publish. Copy a post or download the full plan as a CSV. Your edits and settings save in this browser, and the tool does not post to social networks.",
    category: "Marketing",
    icon: "Megaphone",
    keywords: [
      "social media content calendar",
      "social media planner",
      "content calendar",
      "social media captions",
      "content hooks",
      "social media marketing tool",
      "365 day content plan",
      "content plan",
      "marketing plan",
      "content ideas",
      "instagram captions",
      "video scripts",
    ],
    status: "new",
  },
  {
    slug: "meditation-timer",
    name: "Meditation Timer & Breath Pacer",
    description:
      "A simple meditation timer with a soft bell and a guided breath pacer for box breathing and 4-7-8.",
    about:
      "Sit for 3 to 30 minutes with a quiet countdown ring and a soft bell at the start and end. Switch to the breath pacer to follow box breathing (4-4-4-4), 4-7-8, calm breathing (4-6) or even breathing (5-5). A gentle circle grows and shrinks with each phase so you can follow without counting. Pick a session of 1, 3 or 5 minutes and watch the round counter. Sound is made in your browser with the Web Audio API, so there is nothing to download, and the bell can be turned off. Works in the tab and stores nothing.",
    category: "Planner",
    icon: "Wind",
    keywords: [
      "meditation timer",
      "breath pacer",
      "box breathing",
      "4-7-8 breathing",
      "breathing exercise",
      "mindfulness timer",
      "calm breathing",
      "relaxation timer",
      "breathing timer",
    ],
    status: "new",
  },
  {
    slug: "dream-journal",
    name: "Dream Journal & Symbol Finder",
    description:
      "Write down your dreams and see the symbols that repeat, with a dictionary of common dream symbols.",
    about:
      "Write a dream with its date, a title and how you felt. As you type, the tool scans the text and tags common dream symbols such as water, falling, flying, teeth, a house or a snake. Add your own symbols to any dream. Look up more than 50 symbols in the finder to read a short reflection and a question to think about, and see which symbols keep coming back across your dreams. Save as many dreams as you like, delete them at any time, and download the whole journal as a PDF. Everything is stored in your browser only.",
    category: "Planner",
    icon: "MoonStar",
    keywords: [
      "dream journal",
      "dream dictionary",
      "dream symbols",
      "dream interpretation",
      "dream log",
      "dream meaning",
      "symbol finder",
      "dream diary",
    ],
    status: "new",
  },
  {
    slug: "water-intake-calculator",
    name: "Water Intake Calculator & Tracker",
    description:
      "Work out your daily water goal from your weight, activity and weather, and track your drinks through the day.",
    about:
      "Enter your weight, how many minutes you are active each day and the weather to get a daily water goal in litres, cups, bottles or US fl oz. The guide uses 33 ml per kg, adds 350 ml for each 30 minutes of activity and adjusts for weather, with a clear note that it is a general guide, not medical advice. Send the goal to the tracker, then log drinks in one tap: 250 ml, 500 ml, 750 ml or any custom amount. A progress bar shows how far you are from today's goal, and the last 7 days are kept in a simple chart. Download a printable weekly sheet with check boxes for each cup, or clear your history at any time. Your tracker stays on your device.",
    category: "Calculators",
    icon: "Droplets",
    keywords: [
      "water intake calculator",
      "water tracker",
      "how much water should i drink",
      "daily water goal",
      "hydration calculator",
      "water log",
      "drink water tracker",
    ],
    status: "new",
  },
  {
    slug: "sleep-calculator",
    name: "Sleep Calculator & Sleep Diary",
    description:
      "Find the best bedtime or wake time from 90-minute sleep cycles, and keep a simple sleep diary.",
    about:
      "Choose a wake time and see the bedtimes that give you 6, 5 or 4 full sleep cycles (9, 7.5 or 6 hours), or choose a bedtime and see the matching wake times. The sums use 90-minute cycles and 15 minutes to fall asleep. Switch to the sleep diary to log each night: date, bedtime, wake time, a quality score from 1 to 5 and a short note. The diary shows your average sleep and average quality, and you can download all nights as a PDF for yourself or your doctor. A clear note explains that sleep needs vary and the guide is not medical advice. Your diary stays on your device.",
    category: "Calculators",
    icon: "BedDouble",
    keywords: [
      "sleep calculator",
      "bedtime calculator",
      "wake up time calculator",
      "sleep cycle calculator",
      "sleep diary",
      "sleep tracker",
      "when should i go to bed",
      "sleep log",
    ],
    status: "new",
  },
  {
    slug: "doctor-visit-prep",
    name: "Doctor Visit Prep",
    description:
      "Organise your symptoms, medicines and questions into a clean one-page summary for your next doctor visit.",
    about:
      "Before an appointment, list the date and doctor, the main reason for the visit, your symptoms with when they started and how bad they are, and your medicines and supplements with dose and frequency. Add allergies, the questions you want to ask (one per line) and recent changes or things you have tried. The summary updates as you type. Copy it, or download a tidy PDF to print or bring on your phone. The form saves in your browser, so you can add to it before the visit. The sheet is a personal record to help you talk with your doctor, not medical advice or a diagnosis. Your notes are never sent to a server.",
    category: "Planner",
    icon: "Stethoscope",
    keywords: [
      "doctor visit prep",
      "appointment preparation",
      "symptom list",
      "questions for my doctor",
      "medication list",
      "medical appointment planner",
      "patient summary",
    ],
    status: "new",
  },
  {
    slug: "grief-loss-workbook",
    name: "Grief & Loss Workbook",
    description:
      "A gentle guided workbook to write about loss, keep memories close and find small things that help.",
    about:
      "Work through eight short sections at your own pace: about my loss, what I feel today, memories I want to keep, a letter to you, words I never got to say, small things that help, people I can lean on, and a note to myself. Each section has a few gentle prompts and room to write. Move between sections with the tabs, and a counter shows how many prompts you have written. Download the workbook as a PDF with every prompt and your answers, ready to print or keep. Answers save in your browser only. The workbook is not therapy, and the page shares when to reach out for support.",
    category: "Planner",
    icon: "BookHeart",
    keywords: [
      "grief workbook",
      "grief journal",
      "loss journal",
      "bereavement workbook",
      "grief prompts",
      "coping with loss",
      "grief activities",
      "printable grief journal",
    ],
    status: "new",
  },
  {
    slug: "self-care-plan-builder",
    name: "Self-Care Plan Builder",
    description:
      "Pick small self-care actions for body, mind, mood, people and energy, and save your own plan as a PDF.",
    about:
      "Build a simple self-care plan from five areas: calm my body, clear my mind, lift my mood, connect with people and protect my energy. Tap the ideas that fit, add your own actions, and write a short note for a hard day. A counter shows how many actions are in your plan. Copy the plan or download it as a PDF to print or keep. The plan saves in your browser only. It is a gentle guide, not medical advice.",
    category: "Planner",
    icon: "HeartPulse",
    keywords: [
      "self-care plan",
      "self-care ideas",
      "wellbeing plan",
      "self-care checklist",
      "mental health plan",
      "daily self-care",
      "self-care worksheet",
      "coping plan",
    ],
    status: "new",
  },
  {
    slug: "stress-burnout-checkin",
    name: "Stress & Burnout Check-in",
    description:
      "Answer nine quick questions to see how much stress and strain you carry, with small steps that can help.",
    about:
      "Rate nine short statements from not at all to almost every day. The tool adds up a score out of 27 and shows a gentle band: low, moderate, high or very high, with a few small steps that may help. Save each check-in to see how things change over time, delete old ones, and download your history as a PDF. This check-in is a self-reflection aid, not a diagnosis or medical advice. Your answers stay on this device only.",
    category: "Planner",
    icon: "Gauge",
    keywords: [
      "stress check-in",
      "burnout test",
      "stress quiz",
      "burnout quiz",
      "stress level",
      "how stressed am i",
      "wellbeing check-in",
      "burnout symptoms",
    ],
    status: "new",
  },
  {
    slug: "grounding-54321",
    name: "5-4-3-2-1 Grounding Reset",
    description:
      "A slow five-step grounding exercise that guides you through your senses to bring you back to the present.",
    about:
      "Move through five gentle steps: notice five things you can see, four you can touch, three you can hear, two you can smell and one you can taste. Type what you notice at each step, or just look and listen. At the end, see everything you noticed and download it as a PDF if you like. Step through at your own pace with Back and Next. Your notes stay in this browser only. This is a calming exercise, not medical advice.",
    category: "Planner",
    icon: "Compass",
    keywords: [
      "5-4-3-2-1 grounding",
      "grounding exercise",
      "sensory grounding",
      "grounding technique",
      "anxiety grounding",
      "panic relief",
      "mindfulness exercise",
      "calm down",
    ],
    status: "new",
  },
  ...WORD_LAB_TOOLS.map((tool) => ({
    slug: tool.slug,
    name: tool.name,
    description: tool.description,
    about: tool.about,
    category: tool.category,
    puzzleGroup: tool.puzzleGroup,
    icon: tool.icon,
    keywords: tool.keywords,
  })),
  ...CARD_TOOLS.map((tool) => ({
    slug: tool.slug,
    name: tool.name,
    description: tool.description,
    about: tool.about,
    category: tool.category,
    cardGroup: tool.cardGroup,
    icon: tool.icon,
    keywords: tool.keywords,
  })),
  ...BOARD_TOOLS.map((tool) => ({
    slug: tool.slug,
    name: tool.name,
    description: tool.description,
    about: tool.about,
    category: tool.category,
    boardGroup: tool.boardGroup,
    icon: tool.icon,
    keywords: tool.keywords,
  })),
];

/** True when the tool can show in public lists, search and the sitemap. */
export function isPublicTool(tool: Tool): boolean {
  return tool.status !== "retired" && !tool.adminOnly;
}

/** Tools shown to visitors and members. Retired and admin-only tools are left out. */
export const tools: Tool[] = catalogTools.filter(isPublicTool);

/** Every tool in the catalog, including retired and admin-only tools. */
export const allTools: Tool[] = catalogTools;

export function getTool(slug: string): Tool | undefined {
  return catalogTools.find((tool) => tool.slug === slug);
}

/**
 * Where a tool opens. An app with its own page opens in a new tab, because it
 * runs full screen; every other tool opens its normal tool page.
 */
export function toolOpenTarget(tool: Tool): { href: string; newTab: boolean } {
  return tool.appUrl
    ? { href: tool.appUrl, newTab: true }
    : { href: `/tools/${tool.slug}`, newTab: false };
}

/** Puzzle tools in one collection, sorted alphabetically by display name. */
export function puzzleToolsByGroup(group: PuzzleGroup, source: Tool[] = tools): Tool[] {
  return source
    .filter((tool) => tool.puzzleGroup === group)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Card tools in one collection, sorted alphabetically by display name. */
export function cardToolsByGroup(group: CardGroup, source: Tool[] = tools): Tool[] {
  return source
    .filter((tool) => tool.cardGroup === group)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Board tools in one collection, sorted alphabetically by display name. */
export function boardToolsByGroup(group: BoardGroup, source: Tool[] = tools): Tool[] {
  return source
    .filter((tool) => tool.boardGroup === group)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Games in one collection, sorted alphabetically by display name. */
export function gameToolsByGroup(group: GameGroup, source: Tool[] = tools): Tool[] {
  return source
    .filter((tool) => tool.gameGroup === group)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function categorySlug(name: string): string {
  return name.toLowerCase();
}

export function getCategoryBySlug(slug: string) {
  return categories.find((category) => category.slug === slug);
}

/** Lowercase, strip punctuation, collapse spaces. Used by search and matching. */
function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** True when the two words are at most `max` edits apart. */
function withinEdits(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + cost);
      row.push(value);
      if (value < best) best = value;
    }
    /* The final distance cannot be lower than the smallest value in a row. */
    if (best > max) return false;
    previous = row;
  }

  return previous[b.length] <= max;
}

type SearchEntry = {
  tool: Tool;
  name: string;
  nameWords: string[];
  keywords: string[];
  haystack: string;
};

/** Built once when the module loads, so a search does not rebuild strings. */
const searchIndex: SearchEntry[] = tools
  .filter((tool) => tool.status !== "retired")
  .map((tool) => {
    const name = normalize(tool.name);
    return {
      tool,
      name,
      nameWords: name.split(" ").filter(Boolean),
      keywords: tool.keywords.map(normalize),
      haystack: normalize(
        [
          tool.name,
          tool.description,
          tool.about,
          tool.category,
          tool.puzzleGroup ?? "",
          tool.cardGroup ?? "",
          tool.boardGroup ?? "",
          ...tool.keywords,
        ].join(" ")
      ),
    };
  });

/** Score for one word of the query. Zero means this tool does not match. */
function scoreToken(entry: SearchEntry, token: string): number {
  if (entry.name === token) return 60;
  if (entry.name.startsWith(token)) return 40;
  if (entry.nameWords.some((word) => word.startsWith(token))) return 30;
  if (entry.name.includes(token)) return 24;
  if (entry.keywords.some((keyword) => keyword === token)) return 22;
  if (entry.keywords.some((keyword) => keyword.split(" ").some((word) => word.startsWith(token)))) return 18;
  if (entry.keywords.some((keyword) => keyword.includes(token))) return 14;
  if (entry.haystack.includes(token)) return 8;

  /* A small typo still finds the tool: "pasword" finds "password". */
  if (token.length >= 4) {
    const max = token.length >= 7 ? 2 : 1;
    const words = [...entry.nameWords, ...entry.keywords.flatMap((keyword) => keyword.split(" "))];
    if (words.some((word) => word.length >= 3 && withinEdits(token, word, max))) return 5;
  }

  return 0;
}

/**
 * Tools that match every word of the query, best match first. A name match beats
 * a keyword match, and a keyword match beats a description match.
 */
export function searchTools(query: string): Tool[] {
  const q = normalize(query);
  if (!q) return tools.filter((tool) => tool.status !== "retired");

  const tokens = q.split(" ").filter(Boolean);
  const scored: { tool: Tool; score: number }[] = [];

  for (const entry of searchIndex) {
    let total = 0;
    let matchesAll = true;

    for (const token of tokens) {
      const score = scoreToken(entry, token);
      if (score === 0) {
        matchesAll = false;
        break;
      }
      total += score;
    }

    if (!matchesAll) continue;
    if (entry.name.includes(q)) total += 20;
    scored.push({ tool: entry.tool, score: total });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
    .map((item) => item.tool);
}

/** The closest tool name for a query that found nothing, or null. */
export function suggestSearch(query: string): string | null {
  const q = normalize(query);
  if (q.length < 3) return null;

  let best: { name: string; distance: number } | null = null;

  for (const entry of searchIndex) {
    const candidates = [entry.name, ...entry.keywords];
    for (const candidate of candidates) {
      if (candidate.length < 3) continue;
      const max = Math.max(1, Math.min(3, Math.floor(candidate.length / 3)));
      if (!withinEdits(q, candidate, max)) continue;
      const distance = Math.abs(candidate.length - q.length);
      if (!best || distance < best.distance) best = { name: entry.tool.name, distance };
    }
  }

  return best?.name ?? null;
}

/** Tools that share a category, a group or keywords with this one. */
export function relatedTools(tool: Tool, limit = 3): Tool[] {
  const keywords = new Set(tool.keywords.map(normalize));
  const group = tool.puzzleGroup ?? tool.cardGroup ?? tool.boardGroup ?? null;
  const habitTools = new Set<string>(HABIT_TOOL_SLUGS);
  const isHabitTool = habitTools.has(tool.slug);

  return tools
    .filter((item) => item.slug !== tool.slug && item.status !== "retired")
    .map((item) => {
      let score = 0;
      if (item.category === tool.category) score += 3;
      if (group && (item.puzzleGroup ?? item.cardGroup ?? item.boardGroup) === group) score += 3;
      /* The eating-habit tools belong together, even when they sit in different categories. */
      if (isHabitTool && habitTools.has(item.slug)) score += 6;
      for (const keyword of item.keywords) if (keywords.has(normalize(keyword))) score += 2;
      if (item.popular) score += 1;
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function popularTools(): Tool[] {
  return tools.filter((tool) => tool.popular && tool.status !== "retired");
}

/**
 * A fresh mix for the home page. Popular tools come first, then other active
 * tools fill the rest, so the suggestion row changes on each visit.
 */
export function suggestedTools(limit = 8): Tool[] {
  const mix = (list: Tool[]) => {
    const copy = [...list];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[swap]] = [copy[swap], copy[index]];
    }
    return copy;
  };

  const active = tools.filter((tool) => tool.status !== "retired");
  const preferred = mix(active.filter((tool) => tool.popular));
  const seen = new Set(preferred.map((tool) => tool.slug));
  const rest = mix(active.filter((tool) => !seen.has(tool.slug)));
  return [...preferred, ...rest].slice(0, limit);
}

export type ToolSort = "az" | "popular";

/** A copy of the list in the requested order. */
export function sortTools(list: Tool[], sort: ToolSort): Tool[] {
  const byName = (a: Tool, b: Tool) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

  if (sort === "popular") {
    return [...list].sort(
      (a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)) || byName(a, b)
    );
  }

  return [...list].sort(byName);
}
