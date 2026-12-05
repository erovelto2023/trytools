// Manuscript import: turn a plain-text, Markdown or Word manuscript into
// Book Builder sections. The splitter is deliberately conservative: it only
// treats a line as a heading when the whole line looks like one, so prose that
// happens to start with "Chapter One" is not cut apart.
import path from "node:path";

const MAX_HEADING = 140;
const WORD_NUMBERS =
  "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|" +
  "twenty(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|" +
  "thirty(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|" +
  "forty(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|" +
  "fifty(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|" +
  "sixty(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|" +
  "seventy(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|" +
  "eighty(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|" +
  "ninety(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?";
const NUMBER = `[0-9]{1,3}|[ivxlcdm]{1,12}|${WORD_NUMBERS}`;

const FRONT_HEADINGS = [
  ["epigraph", "Epigraph", /^epigraph(?:\s*[:\-–—]\s*(.*))?$/i],
  ["foreword", "Foreword", /^foreword(?:\s*[:\-–—]\s*(.*))?$/i],
  ["preface", "Preface", /^preface(?:\s*[:\-–—]\s*(.*))?$/i],
  ["introduction", "Introduction", /^introduction(?:\s*[:\-–—]\s*(.*))?$/i],
  ["dedication", "Dedication", /^dedication(?:\s*[:\-–—]\s*(.*))?$/i],
];

const BACK_HEADINGS = [
  ["acknowledgements", "Acknowledgements", /^acknowledge?ments?(?:\s*[:\-–—]\s*(.*))?$/i],
  ["author-note", "Author's Note", /^(?:author['’]?s\s+note|a\s+note\s+from\s+the\s+author)(?:\s*[:\-–—]\s*(.*))?$/i],
  ["about-author", "About the Author", /^about\s+the\s+author(?:\s*[:\-–—]\s*(.*))?$/i],
  ["also-by", "Also By", /^also\s+by(?:\s+(.*))?$/i],
  ["afterword", "Afterword", /^afterword(?:\s*[:\-–—]\s*(.*))?$/i],
  ["appendix", "Appendix", /^appendix(?:\s+[a-z0-9]+)?(?:\s*[:\-–—]\s*(.*))?$/i],
  ["bibliography", "Bibliography", /^bibliography(?:\s*[:\-–—]\s*(.*))?$/i],
  ["index", "Index", /^index(?:\s*[:\-–—]\s*(.*))?$/i],
  ["glossary", "Glossary", /^glossary(?:\s*[:\-–—]\s*(.*))?$/i],
  ["reading-guide", "Reading Group Guide", /^reading\s+group\s+guide(?:\s*[:\-–—]\s*(.*))?$/i],
  ["book-club", "Book Club Questions", /^book\s+club\s+questions(?:\s*[:\-–—]\s*(.*))?$/i],
  ["discussion", "Discussion Questions", /^discussion\s+questions(?:\s*[:\-–—]\s*(.*))?$/i],
  ["works-cited", "Works Cited", /^works\s+cited(?:\s*[:\-–—]\s*(.*))?$/i],
  ["references", "References", /^references(?:\s*[:\-–—]\s*(.*))?$/i],
  ["further-reading", "Further Reading", /^further\s+reading(?:\s*[:\-–—]\s*(.*))?$/i],
];

const TITLE_CASE_WORD = (value) => value.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

function numberLabel(value) {
  const raw = String(value || "").trim();
  if (/^[0-9]+$/.test(raw)) return raw;
  if (/^[ivxlcdm]+$/i.test(raw)) return raw.toUpperCase();
  return TITLE_CASE_WORD(raw.replace(/-/g, " "));
}

function cleanHeading(line) {
  let value = String(line ?? "").replace(/\r/g, "").trim();
  const markdown = value.match(/^(#{1,6})\s+(.*)$/);
  let level = 0;
  if (markdown) {
    level = markdown[1].length;
    value = markdown[2];
  }
  value = value
    .replace(/^\*\*(.+?)\*\*$/, "$1")
    .replace(/^__(.+?)__$/, "$1")
    .replace(/\s+#+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  return { value, level };
}

function labelMatch(value, pattern) {
  const match = value.match(pattern);
  return match ? (match[1] || "").trim() : null;
}

function copyrightMatch(value) {
  if (/^copyright$/i.test(value)) return "";
  if (!/^(copyright|©|\(c\))/i.test(value)) return null;
  if (value.length > 120) return null;
  if (!/©|\(c\)|\d{4}|\bby\b/i.test(value)) return null;
  return value;
}

/**
 * Parse one line as a structural heading. Returning null is the important
 * case: ordinary prose, title-page lines and Markdown section headings that
 * are only emphasis should stay in the section body.
 */
export function parseHeadingLine(line) {
  const { value, level } = cleanHeading(line);
  if (!value || value.length > MAX_HEADING) return null;

  if (/^(table\s+of\s+contents|contents|title\s+page|half\s+title)$/i.test(value)) {
    return { skip: true, type: "contents" };
  }

  const copyright = copyrightMatch(value);
  if (copyright !== null) {
    return { kind: "front", type: "copyright", title: "Copyright", inlineBody: copyright };
  }

  const praise = value.match(/^praise\s+for(?:\s+(.*))?$/i);
  if (praise) {
    return {
      kind: "front",
      type: "praise",
      title: "Praise",
      inlineBody: (praise[1] || "").trim(),
    };
  }

  for (const [type, title, pattern] of FRONT_HEADINGS) {
    const inline = labelMatch(value, pattern);
    if (inline !== null) {
      return { kind: "front", type, title, inlineBody: inline };
    }
  }

  for (const [type, title, pattern] of BACK_HEADINGS) {
    const inline = labelMatch(value, pattern);
    if (inline !== null) {
      return {
        kind: "back",
        type,
        title: type === "appendix" ? value : title,
        inlineBody: inline,
      };
    }
  }

  const chapter = value.match(
    new RegExp(`^chapter\\s+(${NUMBER})(?:\\s*[:.\\u2014\\u2013-]\\s*(.+?))?\\s*\\.?\\s*$`, "i")
  );
  if (chapter) {
    const subtitle = (chapter[2] || "").trim();
    const fallback = `Chapter ${numberLabel(chapter[1])}`;
    return { kind: "chapter", type: "chapter", title: subtitle || fallback };
  }

  const special = value.match(/^(prologue|epilogue|interlude|prelude)(?:\s*[:\-–—]\s*(.+))?$/i);
  if (special) {
    return { kind: "chapter", type: "chapter", title: value };
  }

  const part = value.match(
    new RegExp(`^(part|book)\\s+(${NUMBER})(?:\\s*[:.\\u2014\\u2013-]\\s*(.+?))?\\s*\\.?\\s*$`, "i")
  );
  if (part) {
    return { kind: "chapter", type: "chapter", title: value };
  }

  // A level-2 Markdown heading is a useful chapter signal for .md files and for
  // Word paragraphs styled Heading 1 (the docx reader marks those as ##).
  if (level === 2) {
    return { kind: "chapter", type: "chapter", title: value, generic: true };
  }

  return null;
}

function cleanBody(lines) {
  return String(lines.join("\n"))
    .replace(/\u000c/g, "\n\n")
    .replace(/\u00a0/g, " ")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function filenameTitle(name) {
  const base = path.basename(String(name || ""));
  return (
    base
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim() || "Manuscript"
  );
}

function guessMetadata(lines, fallbackTitle, beforeChapter) {
  const entries = [];
  lines.forEach((line, index) => {
    if (line.trim()) entries.push({ line: line.trim(), index });
  });
  if (!entries.length) return { title: fallbackTitle, author: "", remainder: "" };

  const first = entries[0];
  const firstClean = cleanHeading(first.line).value;
  const firstLevel = cleanHeading(first.line).level;
  const firstIsCopyright = /^(copyright|©|\(c\)|all rights reserved)\b/i.test(firstClean);
  const firstIsDedication = /^(for|to|in memory|this book is for|dedicated)\b/i.test(firstClean);
  const looksLikeTitle =
    firstClean.length <= 120 &&
    !/[.!?]$/.test(firstClean) &&
    !firstIsCopyright &&
    !firstIsDedication;

  const nameLike = (value) =>
    /^[A-Z][A-Za-z.'’\-]*(?:\s+[A-Z][A-Za-z.'’\-]*){1,3}$/.test(value) &&
    !/^(a|an|the|by)\b/i.test(value) &&
    !/\b(novel|story|book|romance|mystery|thriller|series|edition)\b/i.test(value);

  const byLine = entries.slice(1, 4).find((entry) => /^by\s+\S/i.test(cleanHeading(entry.line).value));
  const nameEntry = entries
    .slice(1, 4)
    .find((entry) => nameLike(cleanHeading(entry.line).value));

  const titlePageShape =
    firstLevel === 1 ||
    Boolean(byLine) ||
    Boolean(nameEntry) ||
    (beforeChapter && entries.length <= 3) ||
    /^[A-Z][A-Z\s\d'’.,:;!?&-]{2,}$/.test(firstClean);

  let title = "";
  let author = "";
  let subtitle = "";
  const consumed = new Set();

  if (looksLikeTitle && titlePageShape) {
    title = firstClean;
    consumed.add(first.index);
    const authorEntry = byLine || nameEntry;
    if (authorEntry) {
      // A short line between the title and author is normally the subtitle or
      // series line, not a front-matter page.
      const authorIndex = entries.indexOf(authorEntry);
      const between = entries.slice(1, authorIndex).filter((entry) => entry.line.trim());
      if (between.length === 1 && between[0].line.length <= 160) {
        subtitle = cleanHeading(between[0].line).value;
        consumed.add(between[0].index);
      }
    } else if (entries[1]) {
      const candidate = cleanHeading(entries[1].line).value;
      if (/^(a|an|the|book|volume|novel|series)\b/i.test(candidate) && candidate.length <= 160) {
        subtitle = candidate;
        consumed.add(entries[1].index);
      }
    }
    if (byLine) {
      author = cleanHeading(byLine.line).value.replace(/^by\s+/i, "").trim();
      consumed.add(byLine.index);
    } else if (nameEntry) {
      author = cleanHeading(nameEntry.line).value;
      consumed.add(nameEntry.index);
    }
  }

  const remainder = lines
    .filter((line, index) => line.trim() && !consumed.has(index))
    .join("\n")
    .trim();

  return { title: title || fallbackTitle, author, subtitle, remainder };
}

function preambleSection(remainder) {
  const body = cleanBody(String(remainder || "").split("\n"));
  if (!body) return null;
  if (/^(copyright|©|\(c\)|all rights reserved)\b/i.test(body)) {
    return { kind: "front", type: "copyright", title: "Copyright", subtitle: "", body };
  }
  return { kind: "front", type: "other", title: "Front Matter", subtitle: "", body };
}

function totalWords(sections) {
  return sections.reduce(
    (sum, section) => sum + String(section.body || "").trim().split(/\s+/).filter(Boolean).length,
    0
  );
}

/**
 * Split a manuscript into Book Builder sections.
 * @param {string} source
 * @param {{name?: string}} options
 */
export function parseManuscript(source, { name = "manuscript" } = {}) {
  const raw = String(source ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u000c/g, "\n\n")
    .replace(/[\u200b-\u200d\ufeff]/g, "");

  if (!raw.trim()) {
    return {
      title: filenameTitle(name),
      author: "",
      sections: [],
      counts: { chapters: 0, front: 0, back: 0, words: 0 },
      warnings: ["That file had no readable text."],
    };
  }

  const lines = raw.split("\n");
  const events = [];
  lines.forEach((line, index) => {
    const heading = parseHeadingLine(line);
    if (heading) events.push({ ...heading, index });
  });

  // If the manuscript has explicit chapter headings, a level-2 Markdown
  // heading is far more likely to be a scene/subheading than another chapter.
  // When there are no explicit chapter headings, Heading 1 styles from Word
  // (and standalone ## headings in Markdown) become the chapter divisions.
  const structuralEvents = events.some((event) => event.kind === "chapter" && !event.generic)
    ? events.filter((event) => !event.generic)
    : events;

  const fallbackTitle = filenameTitle(name);
  const warnings = [];

  if (!structuralEvents.length) {
    const meta = guessMetadata(lines, fallbackTitle, false);
    const body = cleanBody((meta.remainder || raw).split("\n"));
    const section = {
      kind: "chapter",
      type: "chapter",
      title: meta.title || fallbackTitle,
      subtitle: "",
      body,
    };
    warnings.push(
      "No chapter headings were found. The manuscript was imported as one chapter; use the Writing tab to split it."
    );
    return {
      title: meta.title || fallbackTitle,
      author: meta.author,
      subtitle: meta.subtitle,
      sections: [section],
      counts: { chapters: 1, front: 0, back: 0, words: totalWords([section]) },
      warnings,
    };
  }

  const firstHeading = structuralEvents[0];
  const meta = guessMetadata(
    lines.slice(0, firstHeading.index),
    fallbackTitle,
    firstHeading.kind === "chapter"
  );

  const prepared = [];
  let tocMode = false;
  for (let i = 0; i < structuralEvents.length; i += 1) {
    const event = structuralEvents[i];
    const end = structuralEvents[i + 1]?.index ?? lines.length;
    const body = cleanBody(lines.slice(event.index + 1, end));

    if (event.skip) {
      if (event.type === "contents") tocMode = true;
      continue;
    }

    // A table of contents often repeats chapter titles. Keep skipping entries
    // until one of them has actual prose underneath it.
    if (tocMode) {
      const prose = body.replace(/[\s\d.…·•—–_*]/g, "");
      if (prose.length < 8) continue;
      tocMode = false;
    }

    prepared.push({ ...event, body });
  }

  const preamble = preambleSection(meta.remainder);
  const sections = preamble ? [preamble] : [];

  for (const event of prepared) {
    const body = cleanBody([event.inlineBody || "", event.body].filter(Boolean).join("\n\n").split("\n"));
    sections.push({
      kind: event.kind,
      type: event.type,
      title: event.title,
      subtitle: "",
      body,
    });
  }

  const front = sections.filter((section) => section.kind === "front");
  const chapters = sections.filter((section) => section.kind === "chapter");
  const back = sections.filter((section) => section.kind === "back");

  if (!chapters.length) {
    chapters.push({
      kind: "chapter",
      type: "chapter",
      title: "Chapter One",
      subtitle: "",
      body: "",
    });
    warnings.push(
      "No chapter headings were found. The file was imported with an empty first chapter; add or split chapters in the Writing tab."
    );
  }

  const ordered = [...front, ...chapters, ...back];
  return {
    title: meta.title || fallbackTitle,
    author: meta.author,
    subtitle: meta.subtitle,
    sections: ordered,
    counts: {
      chapters: chapters.length,
      front: front.length,
      back: back.length,
      words: totalWords(ordered),
    },
    warnings,
  };
}
