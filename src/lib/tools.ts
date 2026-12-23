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
  | "Security"
  | "Generators"
  | "Games"
  | "Puzzles"
  | "Cards"
  | "Boards"
  | "Marketing"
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
    description: "Count, clean, transform, read aloud and generate text in a click.",
    icon: "Type",
    image: "/categories/text.webp",
  },
  {
    name: "Developer",
    slug: "developer",
    description: "Format, encode, hash and convert the data you work with every day.",
    icon: "Braces",
    image: "/categories/developer.webp",
  },
  {
    name: "Converters",
    slug: "converters",
    description: "Colors, timestamps, units, images and PDFs, converted instantly.",
    icon: "Repeat",
    image: "/categories/converters.webp",
  },
  {
    name: "Calculators",
    slug: "calculators",
    description: "Quick answers for everyday numbers, spending and eating-habit checks.",
    icon: "Calculator",
    image: "/categories/calculators.webp",
  },
  {
    name: "Images",
    slug: "images",
    description: "Compress, resize and convert images without uploading.",
    icon: "Image",
    image: "/categories/images.webp",
  },
  {
    name: "Security",
    slug: "security",
    description: "Generate strong passwords and check how safe they are.",
    icon: "ShieldCheck",
    image: "/categories/security.webp",
  },
  {
    name: "Generators",
    slug: "generators",
    description: "QR codes, PDFs, invoices, slides, posters, worksheets and printable eating-habit resources.",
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
    description: "Printable trading and playing cards, oracle and affirmation cards, study cards, party cards and recipe cards.",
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
    description: "Plan AI campaigns and books, and research YouTube with live data.",
    icon: "Megaphone",
    image: "/categories/marketing.webp",
  },
  {
    name: "Planner",
    slug: "planner",
    description:
      "Plan eating habits for adults, kids, pregnancy and sport, plus a wedding workspace, moon ritual, sabbat calendar, grimoire, herb and incense notebook, tarot reflection journal, ritual builder and altar supply inventory.",
    icon: "HeartPulse",
    image: "/categories/planner.webp",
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
      "A daily word game and a private custom-list game in one place. The daily answer is the same for every player on a UTC date, and the server reveals it only after the round ends. Daily guesses are checked against the public-domain ENABLE five-letter dictionary. You can start at once without an account. Create, paste, import, edit, export, archive and delete your own word lists; choose a word length from 3 to 12 letters and 4 to 10 tries. Lists stay in your browser and are never uploaded. Repeat letters use real occurrence counting, and every colour also has a symbol and a text label for colour-vision and screen-reader use. The app has its own pages at /word-guess.",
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

export function getTool(slug: string): Tool | undefined {
  return tools.find((tool) => tool.slug === slug);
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
