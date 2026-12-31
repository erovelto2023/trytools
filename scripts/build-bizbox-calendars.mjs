#!/usr/bin/env node
/**
 * Builds the two 2027 calendars for Business in a Box from the CSV files in
 * data/bizbox/:
 *   - src/lib/bizbox/calendar.ts      Niche Business of the Day (original)
 *   - src/lib/bizbox/calendar-plr.ts  365 from your 1,000 niches (PLR)
 * Run: node scripts/build-bizbox-calendars.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MAIN_CSV = "data/bizbox/TryTools_365_Niche_Business_of_the_Day_2027.csv";
const PLR_CSV = "data/bizbox/TryTools_365_from_Your_1000_Niches_PLR_2027.csv";

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cur += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      row.push(cur);
      cur = "";
    } else if (c === "\n") {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else if (c !== "\r") {
      cur += c;
    }
  }
  if (cur || row.length) {
    row.push(cur);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || (r[0] ?? "").trim() !== "");
}

function slugify(value) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function cell(row, index) {
  return String(row[index] ?? "").replace(/\s+/g, " ").trim();
}

const mainCsv = parseCsv(fs.readFileSync(path.join(ROOT, MAIN_CSV), "utf8"));
const plrCsv = parseCsv(fs.readFileSync(path.join(ROOT, PLR_CSV), "utf8"));

function buildDate(day, rawDate) {
  const date = new Date(Date.UTC(2027, 0, day)).toISOString().slice(0, 10);
  const fromCsv = new Date(`${rawDate} UTC`).toISOString().slice(0, 10);
  if (fromCsv !== date) throw new Error(`Date mismatch on day ${day}: "${rawDate}" vs ${date}`);
  return {
    date,
    month: new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }),
  };
}

function checkDays(rows, file) {
  if (rows.length !== 365) throw new Error(`${file}: expected 365 rows, found ${rows.length}`);
  rows.forEach((row, index) => {
    if (Number(cell(row, 0)) !== index + 1) throw new Error(`${file}: bad day number on row ${index + 2}`);
  });
}

const mainHeader = mainCsv[0];
const mainRows = mainCsv.slice(1);
if (mainHeader[4] !== "Business / Niche of the Day") throw new Error(`Unexpected main CSV header: ${mainHeader.join(" | ")}`);
checkDays(mainRows, MAIN_CSV);

const mainDays = mainRows.map((row, index) => {
  const day = index + 1;
  const { date, month } = buildDate(day, cell(row, 1));
  const title = cell(row, 4);
  return {
    day,
    date,
    month,
    theme: cell(row, 3),
    title,
    slug: `day-${day}-${slugify(title)}`,
    whoPays: cell(row, 5),
    tool: cell(row, 6),
    guide: cell(row, 7),
    video: cell(row, 8),
    kit: cell(row, 9),
    pricing: cell(row, 10),
    reuse: cell(row, 11),
    status: cell(row, 12),
    priority: cell(row, 13),
    notes: cell(row, 14),
  };
});

const monthThemes = new Map();
for (const day of mainDays) {
  if (!monthThemes.has(day.month)) monthThemes.set(day.month, day.theme);
}

const plrHeader = plrCsv[0];
const plrRows = plrCsv.slice(1);
if (plrHeader[6] !== "Business of the Day (2027)") throw new Error(`Unexpected PLR CSV header: ${plrHeader.join(" | ")}`);
checkDays(plrRows, PLR_CSV);

const HUB_WORDS = [
  ["Business", /\bbusiness\b/i],
  ["Money", /\bmoney\b/i],
  ["Planner", /\bplanner\b/i],
  ["Writing", /\bwriting\b/i],
  ["Images", /\bimages?\b/i],
  ["Video", /\bvideo\b/i],
  ["Health", /\bhealth\b/i],
  ["Home", /\bhome\b/i],
  ["Habits", /\bhabits?\b/i],
  ["Print", /\bprint\b/i],
  ["Wedding", /\bwedding\b/i],
  ["Games", /\bgames?\b/i],
  ["Developer", /\bdeveloper\b/i],
  ["Everyday", /\beveryday\b/i],
  ["Rituals", /\brituals?\b/i],
];
const CORE_HUBS = ["Business", "Money", "Planner", "Writing"];

const PROPER_START = /^(AI|DIY|Airbnb|Amazon|Android|Chromebook|Facebook|Instagram|iPhone|Mac|Pinterest|Reiki|Windows|YouTube)\b/;
function lowerFirst(text) {
  if (PROPER_START.test(text)) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}
function capFirst(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Who pays for the PLR business, worded only from the niche in the row. */
function plrWhoPays(niche) {
  const n = cell([niche], 0);
  let m = /^Resources for (.+)$/i.exec(n);
  if (m) return `${capFirst(m[1])} looking for resources`;
  m = /^Parenting (.+)$/i.exec(n);
  if (m) return `Parents of ${lowerFirst(m[1])}`;
  m = /^Dating after (.+)$/i.exec(n);
  if (m) return `People dating after ${m[1]}`;
  m = /^Starting a business after (.+)$/i.exec(n);
  if (m) return `People starting a business after ${m[1]}`;
  m = /^Career changes after (.+)$/i.exec(n);
  if (m) return `People changing careers after ${m[1]}`;
  m = /^Returning to work after (.+)$/i.exec(n);
  if (m) return `People returning to work after ${m[1]}`;
  if (/enthusiasts$/i.test(n)) return capFirst(n);
  m = /^(.+) for (.+)$/i.exec(n);
  if (m && !/^personal growth$/i.test(m[2])) return `${capFirst(m[2])} new to ${lowerFirst(m[1])}`;
  return `People interested in ${lowerFirst(n)}`;
}

function plrReuse(row) {
  const niche = cell(row, 5);
  const text = [cell(row, 4), niche, cell(row, 9), cell(row, 11), cell(row, 12)].join(" ");
  const hubs = [...CORE_HUBS];
  for (const [label, word] of HUB_WORDS) {
    if (!hubs.includes(label) && word.test(text)) hubs.push(label);
  }
  const tool = cell(row, 12);
  return `${hubs.join(", ")} hubs — reuse existing calculators and generators to build ${tool} for the ${lowerFirst(niche)} kit.`;
}

const plrDays = plrRows.map((row, index) => {
  const day = index + 1;
  const { date, month } = buildDate(day, cell(row, 1));
  const title = cell(row, 6);
  const category = cell(row, 4);
  const out = {
    day,
    date,
    month,
    theme: monthThemes.get(month) ?? month,
    title,
    slug: `day-${day}-${slugify(title)}`,
    whoPays: plrWhoPays(row[5]),
    tool: cell(row, 12),
    guide: cell(row, 8),
    video: cell(row, 9),
    kit: cell(row, 11),
    pricing: cell(row, 13),
    reuse: plrReuse(row),
    status: cell(row, 15),
    priority: cell(row, 16),
    notes: cell(row, 17),
    category,
    workbook: cell(row, 10),
    retail: cell(row, 14),
  };
  return out;
});

function checkUniqueSlugs(days, label) {
  const seen = new Set();
  for (const day of days) {
    if (seen.has(day.slug)) throw new Error(`${label}: duplicate slug ${day.slug}`);
    seen.add(day.slug);
  }
}

checkUniqueSlugs(mainDays, "main");
checkUniqueSlugs(plrDays, "plr");

function formatRows(rows) {
  return rows
    .map((row) =>
      JSON.stringify(row, null, 1)
        .split("\n")
        .map((line) => ` ${line}`)
        .join("\n")
    )
    .join(",\n");
}

const typeBlock = `export type BizBoxBase = {
  day: number;
  /** Unlock date key, YYYY-MM-DD, from the 2027 calendar. */
  date: string;
  month: string;
  theme: string;
  title: string;
  slug: string;
  whoPays: string;
  tool: string;
  guide: string;
  video: string;
  kit: string;
  pricing: string;
  reuse: string;
  status: string;
  priority: string;
  notes: string;
  /** PLR calendar only: the source category from the 1,000-niche list. */
  category?: string;
  /** PLR calendar only: the workbook contents. */
  workbook?: string;
  /** PLR calendar only: the suggested PLR retail prices. */
  retail?: string;
};`;

const calendarTs = `/* Generated from ${MAIN_CSV} by scripts/build-bizbox-calendars.mjs. Do not edit by hand. */
${typeBlock}

export const BIZBOX_DAYS: BizBoxBase[] = [
${formatRows(mainDays)}
];
`;

const plrTs = `/* Generated from ${PLR_CSV} by scripts/build-bizbox-calendars.mjs. Do not edit by hand. */
import type { BizBoxBase } from "./calendar";

export const BIZBOX_PLR_DAYS: BizBoxBase[] = [
${formatRows(plrDays)}
];
`;

const outDir = path.join(ROOT, "src/lib/bizbox");
fs.writeFileSync(path.join(outDir, "calendar.ts"), calendarTs);
fs.writeFileSync(path.join(outDir, "calendar-plr.ts"), plrTs);
console.log(`Wrote calendar.ts (${mainDays.length} days) and calendar-plr.ts (${plrDays.length} days).`);
