// Atticus-style book builder: an editable edition of a finished manuscript.
// Book Studio writes the raw chapters; this module turns them into a project
// with front/back matter, a theme, and print/e-book exports.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { DATA_DIR } from "./store.js";
import { getBook, listBookFiles, readBookFile } from "./books.js";
import { renderBookPdf } from "./book-pdf.js";
import { renderBookEpub } from "./book-epub.js";
import { renderBookDocx } from "./book-docx.js";

const PROJECTS_FILE = path.join(DATA_DIR, "book-builder.json");
const MAX_SECTIONS = 120;
const MAX_BODY = 1500000;

export const BUILDER_THEMES = {
  finch: {
    label: "Finch",
    bodyFont: "serif",
    headingFont: "serif",
    headingAlign: "center",
    rule: false,
    dropCap: true,
  },
  aether: {
    label: "Aether",
    bodyFont: "serif",
    headingFont: "serif",
    headingAlign: "center",
    rule: true,
    dropCap: false,
  },
  clairmont: {
    label: "Clairmont",
    bodyFont: "classic",
    headingFont: "classic",
    headingAlign: "left",
    rule: true,
    dropCap: false,
  },
  minerva: {
    label: "Minerva",
    bodyFont: "sans",
    headingFont: "sans",
    headingAlign: "center",
    rule: false,
    dropCap: false,
  },
  penelope: {
    label: "Penelope",
    bodyFont: "serif",
    headingFont: "serif",
    headingAlign: "center",
    rule: true,
    dropCap: true,
  },
  titus: {
    label: "Titus",
    bodyFont: "modern",
    headingFont: "modern",
    headingAlign: "left",
    rule: false,
    dropCap: false,
  },
};

export const BUILDER_TRIMS = {
  "5x8": { label: '5" × 8"', width: 360, height: 576 },
  "5.25x8": { label: '5.25" × 8"', width: 378, height: 576 },
  "5.5x8.5": { label: '5.5" × 8.5"', width: 396, height: 612 },
  "6x9": { label: '6" × 9"', width: 432, height: 648 },
  "7x10": { label: '7" × 10"', width: 504, height: 720 },
  custom: { label: "Custom size", width: 432, height: 648 },
};

export const BUILDER_FONTS = {
  serif: "Literary serif",
  classic: "Classic serif",
  sans: "Clean sans",
  modern: "Modern sans",
};

const FONT_KEYS = new Set(Object.keys(BUILDER_FONTS));
const TRIM_KEYS = new Set(Object.keys(BUILDER_TRIMS));
const HEADER_STYLES = new Set(["title", "alternating"]);
const roundToEighth = (value, min, max, fallback) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(min, Math.min(max, n)) * 8) / 8;
};
const THEME_KEYS = new Set(Object.keys(BUILDER_THEMES));
const LANGUAGE_CODES = {
  "English (US)": "en",
  "English (UK)": "en-GB",
  "English (AU)": "en-AU",
  Spanish: "es",
  French: "fr",
  German: "de",
  "Portuguese (BR)": "pt-BR",
  Italian: "it",
  Dutch: "nl",
  Japanese: "ja",
  Korean: "ko",
  "Chinese (Simplified)": "zh",
  Arabic: "ar",
  Hindi: "hi",
};

let projects = [];

const now = () => new Date().toISOString();
const fail = (status, message) => Object.assign(new Error(message), { status });
const text = (value, max = MAX_BODY) => String(value ?? "").slice(0, max);
const oneOf = (value, set, fallback) => (set.has(value) ? value : fallback);

export const countWords = (value = "") => String(value).trim().split(/\s+/).filter(Boolean).length;

function id() {
  return crypto.randomUUID();
}

function sectionId(value) {
  const raw = String(value || "");
  return /^[a-zA-Z0-9-]{6,80}$/.test(raw) ? raw : id();
}

const DEFAULT_SETTINGS = {
  theme: "finch",
  trim: "6x9",
  bodyFont: "serif",
  headingFont: "serif",
  headingAlign: "center",
  rule: false,
  fontSize: 11.5,
  lineHeight: 1.55,
  paragraph: "indent",
  dropCap: true,
  chapterNumber: true,
  sceneBreak: "asterisks",
  sceneBreakText: "* * *",
  header: true,
  headerStyle: "title",
  pageNumbers: true,
  chapterRecto: false,
  headerText: "",
  trimWidth: 6,
  trimHeight: 9,
};

function copyrightFor(project) {
  const year = new Date().getFullYear();
  return `Copyright © ${year} by ${project.author || "the author"}\n\nAll rights reserved. No part of this book may be reproduced or distributed in any form without the prior written permission of the copyright holder, except for brief quotations in a review.\n\nThis is a work of fiction. Names, characters, places and incidents are either the product of the author's imagination or used fictitiously. Any resemblance to actual persons, living or dead, is coincidental.\n\nFirst edition.`;
}

function defaultSections(project) {
  return [
    {
      id: id(),
      kind: "front",
      type: "copyright",
      title: "Copyright",
      subtitle: "",
      body: copyrightFor(project),
    },
    { id: id(), kind: "front", type: "dedication", title: "Dedication", subtitle: "", body: "" },
    {
      id: id(),
      kind: "chapter",
      type: "chapter",
      title: "Untitled Chapter",
      subtitle: "",
      body: "",
    },
    { id: id(), kind: "back", type: "author-note", title: "Author's Note", subtitle: "", body: "" },
    { id: id(), kind: "back", type: "also-by", title: "Also By", subtitle: "", body: "" },
  ];
}

function normaliseSection(raw = {}, index = 0) {
  const kind = ["front", "chapter", "back"].includes(raw.kind) ? raw.kind : "chapter";
  const title = text(raw.title, 240).trim() || (kind === "chapter" ? `Untitled Chapter ${index + 1}` : "Untitled Section");
  return {
    id: sectionId(raw.id),
    kind,
    type: kind === "chapter" ? "chapter" : text(raw.type, 40).trim() || "other",
    title,
    subtitle: text(raw.subtitle, 240).trim(),
    body: text(raw.body).replace(/\r\n/g, "\n").trim(),
  };
}

function normaliseProject(raw = {}) {
  const theme = oneOf(raw.theme, THEME_KEYS, DEFAULT_SETTINGS.theme);
  const preset = BUILDER_THEMES[theme];
  const project = {
    id: sectionId(raw.id),
    bookId: raw.bookId ? text(raw.bookId, 80) : null,
    source: text(raw.source, 160).trim(),
    title: text(raw.title, 180).trim() || "Untitled book",
    subtitle: text(raw.subtitle, 240).trim(),
    author: text(raw.author, 140).trim(),
    publisher: text(raw.publisher, 160).trim(),
    language: text(raw.language, 20).trim() || "en",
    isbn: text(raw.isbn, 32).replace(/[^0-9Xx-]/g, "").trim(),
    description: text(raw.description, 4000).trim(),
    keywords: text(raw.keywords, 500).trim(),
    publicationDate: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.publicationDate || ""))
      ? String(raw.publicationDate)
      : "",
    theme,
    trim: oneOf(raw.trim, TRIM_KEYS, DEFAULT_SETTINGS.trim),
    bodyFont: oneOf(raw.bodyFont, FONT_KEYS, preset.bodyFont || DEFAULT_SETTINGS.bodyFont),
    headingFont: oneOf(raw.headingFont, FONT_KEYS, preset.headingFont || DEFAULT_SETTINGS.headingFont),
    headingAlign: ["center", "left"].includes(raw.headingAlign)
      ? raw.headingAlign
      : preset.headingAlign || DEFAULT_SETTINGS.headingAlign,
    rule: typeof raw.rule === "boolean" ? raw.rule : Boolean(preset.rule),
    fontSize: (() => {
      const n = Number(raw.fontSize);
      return Number.isFinite(n) ? Math.max(8, Math.min(18, n)) : DEFAULT_SETTINGS.fontSize;
    })(),
    lineHeight: (() => {
      const n = Number(raw.lineHeight);
      return Number.isFinite(n) ? Math.max(1.2, Math.min(2.2, n)) : DEFAULT_SETTINGS.lineHeight;
    })(),
    paragraph: raw.paragraph === "spaced" ? "spaced" : "indent",
    dropCap: typeof raw.dropCap === "boolean" ? raw.dropCap : Boolean(preset.dropCap),
    chapterNumber: typeof raw.chapterNumber === "boolean" ? raw.chapterNumber : true,
    sceneBreak: ["asterisks", "line", "blank", "custom"].includes(raw.sceneBreak) ? raw.sceneBreak : "asterisks",
    sceneBreakText: text(raw.sceneBreakText, 12).trim() || "* * *",
    header: typeof raw.header === "boolean" ? raw.header : true,
    headerStyle: oneOf(raw.headerStyle, HEADER_STYLES, "title"),
    pageNumbers: typeof raw.pageNumbers === "boolean" ? raw.pageNumbers : true,
    chapterRecto: typeof raw.chapterRecto === "boolean" ? raw.chapterRecto : false,
    headerText: text(raw.headerText, 160).trim(),
    trimWidth: roundToEighth(raw.trimWidth, 3, 12, 6),
    trimHeight: roundToEighth(raw.trimHeight, 4, 15, 9),
    createdAt: raw.createdAt || now(),
    updatedAt: raw.updatedAt || now(),
    sections: Array.isArray(raw.sections)
      ? raw.sections.slice(0, MAX_SECTIONS).map(normaliseSection)
      : defaultSections(raw),
  };
  if (!project.sections.some((section) => section.kind === "chapter")) {
    project.sections.splice(
      project.sections.findIndex((section) => section.kind === "back") === -1
        ? project.sections.length
        : project.sections.findIndex((section) => section.kind === "back"),
      0,
      normaliseSection({ kind: "chapter", title: "Untitled Chapter", body: "" })
    );
  }
  const used = new Set();
  for (const section of project.sections) {
    if (used.has(section.id)) section.id = id();
    used.add(section.id);
  }
  return project;
}

function summary(project) {
  const chapters = project.sections.filter((section) => section.kind === "chapter");
  return {
    id: project.id,
    bookId: project.bookId,
    source: project.source || "",
    title: project.title,
    subtitle: project.subtitle,
    author: project.author,
    theme: project.theme,
    trim: project.trim,
    trimWidth: project.trimWidth,
    trimHeight: project.trimHeight,
    chapterCount: chapters.length,
    wordCount: project.sections.reduce((sum, section) => sum + countWords(section.body), 0),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

export function publicProject(project) {
  return {
    ...project,
    chapterCount: project.sections.filter((section) => section.kind === "chapter").length,
    wordCount: project.sections.reduce((sum, section) => sum + countWords(section.body), 0),
  };
}

async function persist() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${PROJECTS_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(projects, null, 2));
  await fs.rename(tmp, PROJECTS_FILE);
}

export async function initBookBuilder() {
  try {
    const raw = await fs.readFile(PROJECTS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    projects = Array.isArray(parsed) ? parsed.map(normaliseProject) : [];
  } catch {
    projects = [];
  }
}

export async function listBuilderProjects() {
  return [...projects].map(summary).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export function getBuilderProject(projectId) {
  return projects.find((project) => project.id === projectId) || null;
}

export async function createBuilderProject(body = {}) {
  const title = text(body.title, 180).trim();
  if (!title) throw fail(400, "Give the book a title.");
  const theme = oneOf(body.theme, THEME_KEYS, "finch");
  const preset = BUILDER_THEMES[theme];
  const project = normaliseProject({
    ...body,
    id: id(),
    title,
    subtitle: body.subtitle,
    author: body.author,
    publisher: body.publisher,
    language: body.language || "en",
    source: body.source,
    theme,
    trim: body.trim || "6x9",
    bodyFont: preset.bodyFont,
    headingFont: preset.headingFont,
    headingAlign: preset.headingAlign,
    rule: preset.rule,
    dropCap: preset.dropCap,
    sections:
      Array.isArray(body.sections) && body.sections.length
        ? body.sections
        : defaultSections({ title, author: body.author }),
    createdAt: now(),
    updatedAt: now(),
  });
  projects.push(project);
  await persist();
  return publicProject(project);
}

function stripLeadingHeading(body, title) {
  const lines = String(body || "").replace(/\r\n/g, "\n").trim().split("\n");
  if (!lines.length) return "";
  const first = lines[0].trim();
  if (/^chapter\b/i.test(first)) {
    lines.shift();
    if (lines.length && title && lines[0].trim().toLowerCase() === title.toLowerCase()) lines.shift();
  } else if (title && first.toLowerCase() === title.toLowerCase()) {
    lines.shift();
  } else if (/^(author'?s note|also by|dedication)\b/i.test(first) || /^copyright$/i.test(first)) {
    lines.shift();
  }
  return lines.join("\n").trim();
}

function chapterTitleFromFile(body, index) {
  const lines = String(body || "").replace(/\r\n/g, "\n").trim().split("\n");
  const first = lines[0]?.trim() || "";
  if (/^chapter\b/i.test(first)) return lines[1]?.trim() || `Chapter ${index + 1}`;
  return first && first.length < 100 ? first : `Chapter ${index + 1}`;
}

async function readIfPresent(bookId, filename) {
  try {
    return await readBookFile(bookId, filename);
  } catch {
    return "";
  }
}

export async function createBuilderFromBook(bookId) {
  const book = getBook(bookId);
  if (!book) throw fail(404, "Book not found.");
  const existing = projects.find((project) => project.bookId === bookId);
  if (existing) return publicProject(existing);

  const files = await listBookFiles(bookId);
  const names = new Set(files.map((file) => file.filename));
  const planned = Array.isArray(book.plan?.chapters) ? [...book.plan.chapters].sort((a, b) => a.number - b.number) : [];
  const chapterFiles = files
    .filter((file) => /^chapter-[a-z-]+\.txt$/i.test(file.filename))
    .map((file) => file.filename);

  const sections = [];
  const copyright = await readIfPresent(bookId, "copyright.txt");
  sections.push({
    id: id(),
    kind: "front",
    type: "copyright",
    title: "Copyright",
    subtitle: "",
    body: stripLeadingHeading(copyright, "Copyright") || copyrightFor(book),
  });
  const dedication = await readIfPresent(bookId, "dedication.txt");
  sections.push({
    id: id(),
    kind: "front",
    type: "dedication",
    title: "Dedication",
    subtitle: "",
    body: stripLeadingHeading(dedication, "Dedication"),
  });

  const chapterStubs = planned.length
    ? planned
    : chapterFiles.map((filename, index) => ({
        number: index + 1,
        title: `Chapter ${index + 1}`,
        filename,
      }));

  for (let i = 0; i < chapterStubs.length; i += 1) {
    const stub = chapterStubs[i];
    const filename =
      stub.filename || chapterFiles.find((name) => name === `chapter-${numberWord(stub.number)}.txt`) || chapterFiles[i];
    const raw = filename && names.has(filename) ? await readIfPresent(bookId, filename) : "";
    if (!raw && !planned.length) continue;
    const title = planned.length ? String(stub.title || "").trim() : chapterTitleFromFile(raw, i);
    sections.push({
      id: id(),
      kind: "chapter",
      type: "chapter",
      title,
      subtitle: "",
      body: stripLeadingHeading(raw, title),
    });
  }

  const authorNote = await readIfPresent(bookId, "author-note.txt");
  sections.push({
    id: id(),
    kind: "back",
    type: "author-note",
    title: "Author's Note",
    subtitle: "",
    body: stripLeadingHeading(authorNote, "Author's Note"),
  });
  const alsoBy = await readIfPresent(bookId, "also-by.txt");
  sections.push({
    id: id(),
    kind: "back",
    type: "also-by",
    title: "Also By",
    subtitle: "",
    body: stripLeadingHeading(alsoBy, "Also By"),
  });

  if (!sections.some((section) => section.kind === "chapter")) {
    sections.splice(2, 0, {
      id: id(),
      kind: "chapter",
      type: "chapter",
      title: "Untitled Chapter",
      subtitle: "",
      body: "",
    });
  }

  const theme = "finch";
  const preset = BUILDER_THEMES[theme];
  const project = normaliseProject({
    id: id(),
    bookId,
    source: "",
    title: book.title,
    subtitle: book.subtitle,
    author: book.author,
    publisher: "",
    language: LANGUAGE_CODES[book.settings?.language] || "en",
    theme,
    trim: "6x9",
    bodyFont: preset.bodyFont,
    headingFont: preset.headingFont,
    headingAlign: preset.headingAlign,
    rule: preset.rule,
    dropCap: preset.dropCap,
    sections,
    createdAt: now(),
    updatedAt: now(),
  });
  projects.push(project);
  await persist();
  return publicProject(project);
}

export async function updateBuilderProject(projectId, body = {}) {
  const project = getBuilderProject(projectId);
  if (!project) throw fail(404, "Book builder project not found.");

  const meta = ["title", "subtitle", "author", "publisher", "language", "headerText", "keywords"];
  for (const key of meta) if (key in body) project[key] = text(body[key], key === "headerText" ? 160 : 240).trim();
  if ("description" in body) project.description = text(body.description, 4000).trim();
  if ("isbn" in body) project.isbn = text(body.isbn, 32).replace(/[^0-9Xx-]/g, "").trim();
  if ("publicationDate" in body) {
    project.publicationDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.publicationDate || ""))
      ? String(body.publicationDate)
      : "";
  }
  if (!project.title) throw fail(400, "Give the book a title.");

  if ("theme" in body && THEME_KEYS.has(body.theme)) {
    project.theme = body.theme;
    const preset = BUILDER_THEMES[body.theme];
    if (!("bodyFont" in body)) project.bodyFont = preset.bodyFont;
    if (!("headingFont" in body)) project.headingFont = preset.headingFont;
    if (!("headingAlign" in body)) project.headingAlign = preset.headingAlign;
    if (!("rule" in body)) project.rule = Boolean(preset.rule);
    if (!("dropCap" in body)) project.dropCap = Boolean(preset.dropCap);
  }
  if ("trim" in body && TRIM_KEYS.has(body.trim)) project.trim = body.trim;
  if ("trimWidth" in body) project.trimWidth = roundToEighth(body.trimWidth, 3, 12, project.trimWidth);
  if ("trimHeight" in body) project.trimHeight = roundToEighth(body.trimHeight, 4, 15, project.trimHeight);
  if ("bodyFont" in body && FONT_KEYS.has(body.bodyFont)) project.bodyFont = body.bodyFont;
  if ("headingFont" in body && FONT_KEYS.has(body.headingFont)) project.headingFont = body.headingFont;
  if ("headingAlign" in body && ["center", "left"].includes(body.headingAlign)) project.headingAlign = body.headingAlign;
  if ("paragraph" in body) project.paragraph = body.paragraph === "spaced" ? "spaced" : "indent";
  if ("sceneBreak" in body && ["asterisks", "line", "blank", "custom"].includes(body.sceneBreak)) {
    project.sceneBreak = body.sceneBreak;
  }
  if ("sceneBreakText" in body) project.sceneBreakText = text(body.sceneBreakText, 12).trim() || "* * *";
  if ("headerStyle" in body && HEADER_STYLES.has(body.headerStyle)) project.headerStyle = body.headerStyle;
  for (const key of ["rule", "dropCap", "chapterNumber", "header", "pageNumbers", "chapterRecto"]) {
    if (typeof body[key] === "boolean") project[key] = body[key];
  }
  if ("fontSize" in body) {
    const n = Number(body.fontSize);
    if (Number.isFinite(n)) project.fontSize = Math.max(8, Math.min(18, n));
  }
  if ("lineHeight" in body) {
    const n = Number(body.lineHeight);
    if (Number.isFinite(n)) project.lineHeight = Math.max(1.2, Math.min(2.2, n));
  }

  if (Array.isArray(body.sections)) {
    project.sections = body.sections.slice(0, MAX_SECTIONS).map(normaliseSection);
    if (!project.sections.some((section) => section.kind === "chapter")) {
      project.sections.push(normaliseSection({ kind: "chapter", title: "Untitled Chapter", body: "" }));
    }
    const used = new Set();
    for (const section of project.sections) {
      if (used.has(section.id)) section.id = id();
      used.add(section.id);
    }
  }

  project.updatedAt = now();
  await persist();
  return publicProject(project);
}

export async function deleteBuilderProject(projectId) {
  const index = projects.findIndex((project) => project.id === projectId);
  if (index === -1) throw fail(404, "Book builder project not found.");
  projects.splice(index, 1);
  await persist();
  return true;
}

export function builderFileName(project) {
  return (String(project.title || "book")
    .replace(/[^a-zA-Z0-9 ._-]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80) || "book");
}

export async function builderPdf(projectId) {
  const project = getBuilderProject(projectId);
  if (!project) throw fail(404, "Book builder project not found.");
  return { buffer: renderBookPdf(project), name: `${builderFileName(project)}.pdf` };
}

export async function builderEpub(projectId) {
  const project = getBuilderProject(projectId);
  if (!project) throw fail(404, "Book builder project not found.");
  return { buffer: renderBookEpub(project), name: `${builderFileName(project)}.epub` };
}

export async function builderDocx(projectId) {
  const project = getBuilderProject(projectId);
  if (!project) throw fail(404, "Book builder project not found.");
  return { buffer: renderBookDocx(project), name: `${builderFileName(project)}.docx` };
}

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const TENS = { 20: "twenty", 30: "thirty", 40: "forty", 50: "fifty", 60: "sixty" };

export function numberWord(number) {
  const n = Math.max(1, Math.min(99, Number(number) || 1));
  if (n < 20) return ONES[n];
  const tens = Math.floor(n / 10) * 10;
  const rest = n % 10;
  return rest ? `${TENS[tens]}-${ONES[rest]}` : TENS[tens];
}
