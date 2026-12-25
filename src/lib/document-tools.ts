/**
 * Pure helpers for the document tools: PDF table to spreadsheet, resume text
 * and data, business plan generation, and QR menu files. No DOM or React is
 * touched at module top level, so the functions run in Node tests too.
 */

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

export const MAX_PDF_BYTES = 25 * 1024 * 1024;
export const MAX_TABLE_ROWS = 5000;
export const PDF_PREVIEW_ROWS = 50;

/** Lower-case ASCII slug used in download file names. */
export function fileSlug(value: string, fallback: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || fallback;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export { formatBytes };

/* ------------------------------------------------------------------ */
/* 94. PDF to Excel                                                    */
/* ------------------------------------------------------------------ */

export type PdfTextItem = { str: string; x: number; y: number; width: number; height: number };
export type PdfTextPage = PdfTextItem[];

export const COLUMN_GAP_OPTIONS = [
  { id: "tight", label: "Tight", gap: 8 },
  { id: "normal", label: "Normal", gap: 18 },
  { id: "wide", label: "Wide", gap: 36 },
] as const;

export type ColumnGapId = (typeof COLUMN_GAP_OPTIONS)[number]["id"];

export function gapForColumnGap(id: ColumnGapId): number {
  return COLUMN_GAP_OPTIONS.find((option) => option.id === id)?.gap ?? 18;
}

type LiveItem = { text: string; x: number; end: number; height: number };

/** Groups one page of pdf.js text items into rows, then splits each row into cells. */
function pageToRows(items: PdfTextItem[], gap: number): string[][] {
  type Row = { y: number; height: number; items: LiveItem[] };
  const rows: Row[] = [];
  const withY = items
    .map((item) => ({
      text: String(item.str ?? "").replace(/\s+/g, " ").trim(),
      x: Number.isFinite(item.x) ? item.x : 0,
      end: (Number.isFinite(item.x) ? item.x : 0) + (Number.isFinite(item.width) && item.width > 0 ? item.width : 0),
      height: Number.isFinite(item.height) && item.height > 0 ? item.height : 10,
      y: Number.isFinite(item.y) ? item.y : 0,
    }))
    .filter((item) => item.text.length > 0)
    .sort((a, b) => b.y - a.y);

  for (const item of withY) {
    const last = rows[rows.length - 1];
    const tolerance = Math.max(3, Math.min(last ? last.height : item.height, item.height) * 0.5);
    if (last && Math.abs(last.y - item.y) <= tolerance) {
      last.items.push({ text: item.text, x: item.x, end: item.end, height: item.height });
    } else {
      rows.push({ y: item.y, height: item.height, items: [{ text: item.text, x: item.x, end: item.end, height: item.height }] });
    }
  }

  const out: string[][] = [];
  for (const row of rows) {
    const sorted = [...row.items].sort((a, b) => a.x - b.x);
    const cells: string[] = [];
    let current = "";
    let currentEnd = -Infinity;
    for (const item of sorted) {
      if (current && item.x - currentEnd > gap) {
        cells.push(current);
        current = item.text;
        currentEnd = item.end;
      } else if (!current) {
        current = item.text;
        currentEnd = item.end;
      } else {
        const noSpace = /^[,.;:)!?%]/.test(item.text);
        current = noSpace ? `${current}${item.text}` : `${current} ${item.text}`;
        currentEnd = Math.max(currentEnd, item.end);
      }
    }
    if (current) cells.push(current);
    const cleaned = cells.map((cell) => cell.replace(/\s+/g, " ").trim()).filter((cell, index) => cell.length > 0 || index < cells.length - 1);
    if (cleaned.some((cell) => cell.length > 0)) out.push(cleaned);
  }
  return out;
}

/**
 * Turns text items from one or more PDF pages into table rows.
 * Items on the same line (within half a text height) form a row; cells split
 * where the horizontal gap between two items is wider than `gap` points.
 */
export function tableFromTextItems(pages: PdfTextPage[], gap = 18): string[][] {
  const rows: string[][] = [];
  for (const page of pages) {
    for (const row of pageToRows(page, gap)) rows.push(row);
  }
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (width === 0) return [];
  return rows.map((row) => {
    const next = [...row];
    while (next.length < width) next.push("");
    return next;
  });
}

export function tableToCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? "");
          return /[",\n\r]|^\s|\s$/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
        })
        .join(",")
    )
    .join("\n");
}

/** True for a plain number that Excel can store without losing precision. */
export function isNumericCell(cell: string): boolean {
  const text = cell.trim();
  if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text) && !/^-?\.\d+$/.test(text)) return false;
  const digits = text.replace(/^-/, "").replace(".", "").replace(/^0+/, "");
  return digits.length <= 15;
}

export function columnName(index: number): string {
  let n = Math.max(0, Math.floor(index)) + 1;
  let name = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

export function escapeXml(value: string): string {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function safeSheetName(name: string): string {
  const cleaned = name.replace(/[\[\]:*?/\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31);
  return cleaned || "Sheet1";
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;

const WORKBOOK_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`;

function sheetXml(rows: string[][], header: boolean): string {
  const body = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((cell, cellIndex) => {
          const ref = `${columnName(cellIndex)}${rowIndex + 1}`;
          const style = header && rowIndex === 0 ? ' s="1"' : "";
          const value = String(cell ?? "");
          if (isNumericCell(value)) return `<c r="${ref}"${style}><v>${Number(value)}</v></c>`;
          return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

/**
 * Builds a real .xlsx workbook (one sheet, inline strings) as zip bytes.
 * Numbers stay numbers so the spreadsheet can add and sort them.
 */
export async function buildXlsx(rows: string[][], sheetName = "Sheet1", header = false): Promise<Uint8Array> {
  const JSZip = (await import("jszip")).default;
  const safeName = safeSheetName(sheetName);
  const zip = new JSZip();
  zip.file("[Content_Types].xml", CONTENT_TYPES);
  zip.file("_rels/.rels", ROOT_RELS);
  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(safeName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`
  );
  zip.file("xl/_rels/workbook.xml.rels", WORKBOOK_RELS);
  zip.file("xl/styles.xml", STYLES);
  zip.file("xl/worksheets/sheet1.xml", sheetXml(rows, header));
  zip.file(
    "docProps/core.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escapeXml(safeName)}</dc:title><dc:creator>TryTools</dc:creator></cp:coreProperties>`
  );
  return zip.generateAsync({ type: "uint8array" });
}

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/* ------------------------------------------------------------------ */
/* 95. Resume Builder                                                  */
/* ------------------------------------------------------------------ */

export type ResumeExperience = { role: string; company: string; dates: string; description: string };
export type ResumeEducation = { degree: string; school: string; dates: string };
export type ResumeData = {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  summary: string;
  experience: ResumeExperience[];
  education: ResumeEducation[];
  skills: string;
};

export const DEFAULT_RESUME: ResumeData = {
  name: "Jordan Avery",
  title: "Marketing Manager",
  email: "jordan.avery@example.com",
  phone: "(555) 014-2386",
  location: "Austin, TX",
  website: "linkedin.com/in/jordanavery",
  summary:
    "Marketing manager with seven years of experience planning campaigns, growing organic traffic and leading small creative teams. Comfortable owning a budget, reporting on results and turning customer research into clear plans.",
  experience: [
    {
      role: "Marketing Manager",
      company: "Brightline Studio",
      dates: "2021 – Present",
      description:
        "Lead a team of four across content, email and paid social.\nGrew organic traffic by 62% in 18 months through a weekly publishing plan.\nOwn a $240,000 annual budget and report results to the leadership team each month.",
    },
    {
      role: "Marketing Specialist",
      company: "Northwind Retail",
      dates: "2018 – 2021",
      description:
        "Ran seasonal email campaigns to a list of 80,000 customers.\nCoordinated product launches with design, sales and store teams.\nBuilt a simple reporting dashboard that cut weekly reporting time by half.",
    },
  ],
  education: [
    {
      degree: "B.A. Communications",
      school: "University of Texas at Austin",
      dates: "2014 – 2018",
    },
  ],
  skills: "Marketing strategy, SEO, Content planning, Email marketing, Google Analytics, Team leadership",
};

export function parseSkills(value: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of value.split(/[,\n;]+/)) {
    const skill = part.trim();
    if (!skill) continue;
    const key = skill.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(skill);
  }
  return out;
}

/** Email · phone · location · website — only the parts that are filled in. */
export function resumeContactLine(resume: ResumeData): string {
  return [resume.email, resume.phone, resume.location, resume.website]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" · ");
}

/** Removes leading bullet marks (one or several) from a typed line. */
function stripBullet(line: string): string {
  return line.replace(/^\s*(?:[•\-*]\s*)+/, "").trim();
}

/** Plain-text version of the resume, used by the copy button and tests. */
export function buildResumeText(resume: ResumeData): string {
  const lines: string[] = [];
  lines.push(resume.name.trim() || "Your Name");
  if (resume.title.trim()) lines.push(resume.title.trim());
  const contact = resumeContactLine(resume);
  if (contact) lines.push(contact);

  const summary = resume.summary.trim();
  if (summary) {
    lines.push("", "SUMMARY", summary);
  }

  const jobs = resume.experience.filter(
    (job) => job.role.trim() || job.company.trim() || job.description.trim() || job.dates.trim()
  );
  if (jobs.length) {
    lines.push("", "EXPERIENCE");
    jobs.forEach((job, index) => {
      if (index > 0) lines.push("");
      const head = [job.role.trim(), job.company.trim()].filter(Boolean).join(" — ");
      const titleLine = [head, job.dates.trim()].filter(Boolean).join(" | ");
      if (titleLine) lines.push(titleLine);
      job.description
        .split("\n")
        .map(stripBullet)
        .filter(Boolean)
        .forEach((line) => lines.push(`• ${line}`));
    });
  }

  const schools = resume.education.filter((item) => item.degree.trim() || item.school.trim() || item.dates.trim());
  if (schools.length) {
    lines.push("", "EDUCATION");
    schools.forEach((item) => {
      const head = [item.degree.trim(), item.school.trim()].filter(Boolean).join(" — ");
      const line = [head, item.dates.trim()].filter(Boolean).join(" | ");
      if (line) lines.push(line);
    });
  }

  const skills = parseSkills(resume.skills);
  if (skills.length) lines.push("", "SKILLS", skills.join(" · "));

  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

export function resumeFileName(name: string): string {
  return `${fileSlug(name, "resume")}-resume.pdf`;
}

/* ------------------------------------------------------------------ */
/* 96. Business Plan Generator                                         */
/* ------------------------------------------------------------------ */

export type BusinessPlanInput = {
  businessName: string;
  pitch: string;
  industry: string;
  customers: string;
  products: string;
  pricing: string;
  startupCosts: string;
  monthlyCosts: string;
  averagePrice: string;
  funding: string;
  location: string;
  team: string;
  goals: string;
};

export type BusinessPlanSection = { heading: string; body: string[] };
export type BusinessPlan = { title: string; sections: BusinessPlanSection[] };

export const BUSINESS_PLAN_SECTION_TITLES = [
  "Executive Summary",
  "Business Description",
  "Market Analysis",
  "Products and Services",
  "Marketing and Sales",
  "Operations",
  "Financial Plan",
  "Risks and Mitigations",
  "Milestones",
  "Next Steps",
] as const;

export const DEFAULT_BUSINESS_PLAN_INPUT: BusinessPlanInput = {
  businessName: "Riverbend Coffee Roasters",
  pitch: "Small-batch coffee roasted locally and delivered to homes and cafés on a weekly subscription.",
  industry: "Food and beverage — coffee roasting",
  customers: "Home coffee drinkers aged 25–45 and independent cafés within 20 miles",
  products:
    "Coffee subscriptions (whole bean or ground)\nWholesale beans for cafés and restaurants\nBrewing gear and gift sets",
  pricing: "Subscriptions from $18 a bag, wholesale at $12 a bag, one-off orders through the online store",
  startupCosts: "38000",
  monthlyCosts: "4200",
  averagePrice: "18",
  funding: "25000",
  location: "Roastery unit in Riverbend, online store, local delivery",
  team: "Founder (roaster) and one part-time packer",
  goals:
    "Sign 150 subscribers in the first six months\nOpen 5 wholesale café accounts\nBreak even by month 12",
};

/** Reads a money or count field. Returns null when blank or not a non-negative number. */
export function parseAmount(value: string): number | null {
  const cleaned = value.trim().replace(/[,$£€₹\s]/g, "");
  if (!cleaned) return null;
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

export function formatMoney(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const [whole, fraction] = rounded.toFixed(2).split(".");
  const grouped = (whole ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction === "00" ? `$${grouped}` : `$${grouped}.${fraction}`;
}

function nonEmptyLines(value: string): string[] {
  return value.split("\n").map(stripBullet).filter(Boolean);
}

export type BusinessPlanFigures = {
  startup: number | null;
  monthly: number | null;
  price: number | null;
  funding: number | null;
  yearOneCost: number | null;
  breakEvenUnits: number | null;
  fundingGap: number | null;
};

/** The simple sums shown in the Financial Plan section. */
export function businessPlanFigures(input: BusinessPlanInput): BusinessPlanFigures {
  const startup = parseAmount(input.startupCosts);
  const monthly = parseAmount(input.monthlyCosts);
  const price = parseAmount(input.averagePrice);
  const funding = parseAmount(input.funding);
  const yearOneCost = startup === null && monthly === null ? null : (startup ?? 0) + 12 * (monthly ?? 0);
  const breakEvenUnits = monthly !== null && monthly > 0 && price !== null && price > 0 ? Math.ceil(monthly / price) : null;
  const fundingGap = funding !== null && startup !== null && startup > funding ? startup - funding : null;
  return { startup, monthly, price, funding, yearOneCost, breakEvenUnits, fundingGap };
}

export function generateBusinessPlan(input: BusinessPlanInput): BusinessPlan {
  const name = input.businessName.trim() || "Your business";
  const pitch = input.pitch.trim();
  const industry = input.industry.trim();
  const customers = input.customers.trim();
  const products = nonEmptyLines(input.products);
  const pricing = input.pricing.trim();
  const location = input.location.trim();
  const team = input.team.trim();
  const goals = nonEmptyLines(input.goals);
  const figures = businessPlanFigures(input);
  const { startup, monthly, price, funding, yearOneCost, breakEvenUnits, fundingGap } = figures;

  const financial: string[] = [];
  financial.push(
    startup !== null
      ? `• Startup costs: ${formatMoney(startup)} for one-off costs such as equipment, stock, deposits and setup.`
      : "• Startup costs: [Add one-off costs such as equipment, stock, deposits and setup.]"
  );
  financial.push(
    monthly !== null
      ? `• Monthly running costs: ${formatMoney(monthly)} for rent, wages, marketing, supplies and software.`
      : "• Monthly running costs: [Add rent, wages, marketing, supplies and software per month.]"
  );
  if (yearOneCost !== null) {
    financial.push(
      `• Year-one cost estimate: ${formatMoney(yearOneCost)} (startup costs plus 12 months of running costs, from the figures entered).`
    );
  }
  if (breakEvenUnits !== null && price !== null && monthly !== null) {
    financial.push(
      `• Break-even: about ${breakEvenUnits} sales per month at ${formatMoney(price)} each to cover the ${formatMoney(monthly)} monthly running costs, before owner pay and tax.`
    );
  } else {
    financial.push("• Break-even: [Add monthly running costs and an average sale price to estimate break-even sales.]");
  }
  if (funding !== null) {
    if (startup !== null) {
      if (fundingGap !== null) {
        financial.push(
          `• Funding: ${formatMoney(funding)} planned against ${formatMoney(startup)} in startup costs leaves a gap of ${formatMoney(fundingGap)}.`
        );
      } else {
        financial.push(
          `• Funding: ${formatMoney(funding)} planned. It covers the ${formatMoney(startup)} startup costs and leaves ${formatMoney(funding - startup)} for working capital.`
        );
      }
    } else {
      financial.push(`• Funding: ${formatMoney(funding)} planned. [Add startup costs to compare against it.]`);
    }
  } else {
    financial.push("• Funding: [Add how much money you need and what it will pay for.]");
  }
  financial.push("• These are simple estimates from the numbers entered, not financial advice.");

  const milestones: string[] = [];
  if (goals.length) {
    goals.forEach((goal) => milestones.push(`• ${goal}`));
    milestones.push("• Give each milestone a target date and an owner.");
  } else {
    milestones.push("• 30 days: [Add your first goal, such as a soft launch or first paying customer.]");
    milestones.push("• 90 days: [Add a goal for your first full quarter, such as a subscriber or sales target.]");
    milestones.push("• 12 months: [Add the result that would make the first year a success.]");
  }

  const sections: BusinessPlanSection[] = [
    {
      heading: "Executive Summary",
      body: [
        `${name}${pitch ? `: ${pitch}` : " is a new business. Add a one-line pitch so readers can sum it up quickly."}`,
        industry ? `${name} operates in ${industry}.` : "State the industry so readers know the sector at a glance.",
        customers ? `It serves ${customers}.` : "Add the target customers the business serves.",
        funding !== null
          ? `The plan asks for ${formatMoney(funding)} in funding.`
          : "Add how much funding you need, or note that you will self-fund.",
        "This plan is a working draft built from the answers in the form. Review each section and add real figures before sharing it.",
      ],
    },
    {
      heading: "Business Description",
      body: [
        pitch || "[Describe what the business does and the problem it solves.]",
        industry ? `Industry: ${industry}.` : "Industry: [Add the industry or sector.]",
        location
          ? `Where it operates: ${location}.`
          : "Where it operates: [Add the location, online presence or service area.]",
        team ? `Team: ${team}.` : "Team: [List the founders and key roles.]",
      ],
    },
    {
      heading: "Market Analysis",
      body: [
        customers
          ? `Target customers: ${customers}.`
          : "Target customers: [Describe who buys, where they are and what they need.]",
        industry
          ? `Industry context: the business competes in ${industry}. Describe the demand you see and the trends that help or threaten it.`
          : "Industry context: [Describe the industry and the demand you see.]",
        "Competitors: [List two or three competitors and say what sets this business apart.]",
        "Market size: [Add local or online demand figures if you have them.]",
      ],
    },
    {
      heading: "Products and Services",
      body: [
        ...(products.length
          ? products.map((product) => `• ${product}`)
          : ["• [List each product or service, one per line.]"]),
        pricing
          ? `Pricing and revenue model: ${pricing}.`
          : "Pricing and revenue model: [Explain how you charge and why customers will pay.]",
      ],
    },
    {
      heading: "Marketing and Sales",
      body: [
        customers
          ? `Reach ${customers} through channels where they already spend time.`
          : "Reach your target customers through channels where they already spend time.",
        "Channels: [Pick two or three, such as local social media, search, email, events or referrals, and say what you will spend on each.]",
        pricing
          ? `Sales approach: lead with the offer (${pricing}) and track how first contacts become paying customers.`
          : "Sales approach: [Describe how a first-time customer finds you and becomes a paying customer.]",
        "First-year target: [Add a simple goal, such as the number of customers or monthly revenue.]",
        goals.length
          ? `Goals from the form: ${goals.join("; ")}.`
          : "Goals: [Add your first-year goals so the marketing plan has a clear target.]",
      ],
    },
    {
      heading: "Operations",
      body: [
        location
          ? `Location and channels: ${location}.`
          : "Location and channels: [Say where the business runs from and how orders or bookings are handled.]",
        team ? `People: ${team}.` : "People: [List who does the work and which roles you will hire first.]",
        "Daily operations: [List the key steps from order or booking to delivery, and the tools or suppliers you rely on.]",
        "Quality and compliance: [Note the permits, licences, insurance and checks your industry needs.]",
      ],
    },
    { heading: "Financial Plan", body: financial },
    {
      heading: "Risks and Mitigations",
      body: [
        "• Lower sales than planned — test the price and offer with a small group of real customers before launch.",
        "• Rising costs — review supplier prices each quarter and keep a two-month cost buffer if possible.",
        "• Competition — keep the offer clear and ask early customers why they chose the business.",
        "• Cash flow — track income against the monthly running costs in this plan and keep business money separate.",
        "• Your own risks — [List two risks specific to your product, location or industry, with one mitigation for each.]",
      ],
    },
    { heading: "Milestones", body: milestones },
    {
      heading: "Next Steps",
      body: [
        "• Confirm the figures in the Financial Plan with real quotes from suppliers.",
        "• Talk to 10 potential customers about the offer and the price.",
        "• Choose a legal structure, register the business and open a business bank account.",
        "• Prepare the location, suppliers or website needed to take the first order.",
        "• Review the plan each month and update the costs, prices and goals.",
      ],
    },
  ];

  return { title: `${name} — Business Plan`, sections };
}

export function businessPlanToMarkdown(plan: BusinessPlan): string {
  const parts = plan.sections.map((section, index) => {
    const body = section.body.map((line) => (line.startsWith("• ") ? `- ${line.slice(2)}` : line)).join("\n\n");
    return `## ${index + 1}. ${section.heading}\n\n${body}`;
  });
  return `# ${plan.title}\n\n${parts.join("\n\n")}\n`;
}

export function businessPlanToText(plan: BusinessPlan): string {
  const parts = plan.sections.map((section, index) => `${index + 1}. ${section.heading}\n\n${section.body.join("\n\n")}`);
  return `${plan.title}\n\n${parts.join("\n\n")}\n`;
}

export function businessPlanFileName(name: string): string {
  return `${fileSlug(name, "business")}-business-plan.md`;
}

/* ------------------------------------------------------------------ */
/* 97. QR Menu Builder                                                 */
/* ------------------------------------------------------------------ */

export type MenuItem = { name: string; description: string; price: string };
export type MenuSection = { title: string; items: MenuItem[] };
export type MenuData = { restaurant: string; tagline: string; currency: string; sections: MenuSection[] };

export const MENU_CURRENCIES = [
  { value: "$", label: "$ — dollar" },
  { value: "€", label: "€ — euro" },
  { value: "£", label: "£ — pound" },
  { value: "₹", label: "₹ — rupee" },
  { value: "", label: "No symbol" },
] as const;

export const DEFAULT_MENU: MenuData = {
  restaurant: "Green Olive Café",
  tagline: "Fresh Mediterranean plates, made each morning",
  currency: "$",
  sections: [
    {
      title: "Starters",
      items: [
        { name: "Hummus & warm pita", description: "Whipped chickpeas, olive oil, smoked paprika", price: "6.50" },
        { name: "Falafel bites", description: "Herb falafel with tahini drizzle", price: "7.00" },
        { name: "Lentil soup", description: "Lemon, cumin, fresh coriander", price: "5.50" },
      ],
    },
    {
      title: "Mains",
      items: [
        { name: "Chicken shawarma bowl", description: "Spiced chicken, rice, pickled veg, garlic sauce", price: "13.50" },
        { name: "Grilled halloumi salad", description: "Seasonal greens, tomatoes, mint, pomegranate", price: "11.50" },
        { name: "Lamb kofta wrap", description: "Chargrilled kofta, sumac onions, yoghurt", price: "10.50" },
      ],
    },
    {
      title: "Drinks",
      items: [
        { name: "Mint lemonade", description: "Fresh lemon, mint, sparkling water", price: "3.50" },
        { name: "Turkish coffee", description: "Small pot, served with a square of delight", price: "3.00" },
        { name: "Iced hibiscus tea", description: "Lightly sweetened, served over ice", price: "3.50" },
      ],
    },
  ],
};

export function formatMenuPrice(price: string, currency: string): string {
  const raw = price.trim();
  if (!raw) return "";
  const cleaned = raw.replace(/,/g, "");
  if (/^\d+(?:\.\d+)?$/.test(cleaned)) return `${currency}${Number(cleaned).toFixed(2)}`;
  return raw;
}

export function escapeHtml(value: string): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Trims text and drops items and sections that have no content. */
export function normalizeMenu(menu: MenuData): MenuData {
  const sections: MenuSection[] = [];
  for (const section of menu.sections) {
    const items = section.items
      .map((item) => ({ name: item.name.trim(), description: item.description.trim(), price: item.price.trim() }))
      .filter((item) => item.name || item.description || item.price);
    const title = section.title.trim();
    if (items.length) sections.push({ title, items });
  }
  return {
    restaurant: menu.restaurant.trim(),
    tagline: menu.tagline.trim(),
    currency: menu.currency.trim(),
    sections,
  };
}

export function isValidMenuLink(link: string): boolean {
  const raw = link.trim();
  if (!raw || /\s/.test(raw)) return false;
  try {
    const url = new URL(raw);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

export function menuToText(menu: MenuData): string {
  const clean = normalizeMenu(menu);
  const lines: string[] = [clean.restaurant || "Menu"];
  if (clean.tagline) lines.push(clean.tagline);
  for (const section of clean.sections) {
    lines.push("");
    if (section.title) lines.push(section.title.toUpperCase());
    for (const item of section.items) {
      const price = formatMenuPrice(item.price, clean.currency);
      const name = item.name || "Item";
      lines.push(price ? `- ${name} — ${price}` : `- ${name}`);
      if (item.description) lines.push(`  ${item.description}`);
    }
  }
  return `${lines.join("\n").trim()}\n`;
}

/** A complete, self-contained, mobile-friendly menu page with no external files. */
export function menuToHtml(menu: MenuData): string {
  const clean = normalizeMenu(menu);
  const name = clean.restaurant || "Menu";
  const sections = clean.sections.length
    ? clean.sections
        .map((section) => {
          const items = section.items
            .map((item) => {
              const price = formatMenuPrice(item.price, clean.currency);
              const itemName = escapeHtml(item.name || "Item");
              const description = item.description ? `<p class="desc">${escapeHtml(item.description)}</p>` : "";
              return `<li><div class="row"><span class="name">${itemName}</span><span class="dots" aria-hidden="true"></span><span class="price">${escapeHtml(price)}</span></div>${description}</li>`;
            })
            .join("\n");
          const heading = section.title ? `<h2>${escapeHtml(section.title)}</h2>` : "";
          return `<section class="group">\n${heading}\n<ul>\n${items}\n</ul>\n</section>`;
        })
        .join("\n")
    : `<p class="empty">The menu is being updated. Please check back soon.</p>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(name)} — Menu</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px 16px 40px; background: #f7f3ea; color: #2a241c; font-family: Georgia, "Times New Roman", serif; line-height: 1.5; }
  main { max-width: 660px; margin: 0 auto; }
  header { text-align: center; padding-bottom: 20px; border-bottom: 2px solid #2a241c; }
  h1 { margin: 0; font-size: clamp(28px, 7vw, 40px); letter-spacing: 0.02em; }
  .tagline { margin: 8px 0 0; color: #6b5e4c; font-style: italic; font-size: 16px; }
  .group { margin-top: 28px; }
  h2 { margin: 0 0 10px; font-size: 14px; letter-spacing: 0.16em; text-transform: uppercase; color: #6b4f2a; border-bottom: 1px solid #d9cdb8; padding-bottom: 6px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { padding: 9px 0; }
  .row { display: flex; align-items: baseline; gap: 8px; }
  .name { font-size: 17px; font-weight: 600; }
  .dots { flex: 1; border-bottom: 1px dotted #b7a88f; min-width: 16px; transform: translateY(-3px); }
  .price { font-size: 16px; font-weight: 600; white-space: nowrap; color: #6b4f2a; }
  .desc { margin: 2px 0 0; color: #6b5e4c; font-size: 14px; }
  .empty { margin-top: 28px; text-align: center; color: #6b5e4c; }
  footer { margin-top: 36px; text-align: center; font-size: 12px; color: #8a7d6a; }
  @media (max-width: 420px) { body { padding: 20px 14px 32px; } .name { font-size: 16px; } }
</style>
</head>
<body>
<main>
<header>
<h1>${escapeHtml(name)}</h1>
${clean.tagline ? `<p class="tagline">${escapeHtml(clean.tagline)}</p>` : ""}
</header>
${sections}
<footer>${escapeHtml(name)} · Menu</footer>
</main>
</body>
</html>
`;
}

export function menuFileName(restaurant: string): string {
  return `${fileSlug(restaurant, "menu")}-menu.html`;
}

export function menuQrFileName(restaurant: string): string {
  return `${fileSlug(restaurant, "menu")}-menu-qr.png`;
}

export const MENU_HTML_MIME = "text/html;charset=utf-8";
