// Dependency-free, print-ready PDF layout for the book builder.
// Uses the standard PDF Type1 fonts (Times / Helvetica), so no font files or
// native libraries are required. Text stays selectable and the page geometry
// follows the chosen trim size.
const PAGE_SIZES = {
  "5x8": [360, 576],
  "5.25x8": [378, 576],
  "5.5x8.5": [396, 612],
  "6x9": [432, 648],
  "7x10": [504, 720],
};

const FONT_BASE = {
  serif: {
    regular: "Times-Roman",
    bold: "Times-Bold",
    italic: "Times-Italic",
    bolditalic: "Times-BoldItalic",
  },
  sans: {
    regular: "Helvetica",
    bold: "Helvetica-Bold",
    italic: "Helvetica-Oblique",
    bolditalic: "Helvetica-BoldOblique",
  },
};

const RES = {
  serif: { regular: "F1", bold: "F2", italic: "F3", bolditalic: "F4" },
  sans: { regular: "F5", bold: "F6", italic: "F7", bolditalic: "F8" },
};

// AFM widths, thousandths of an em, for ASCII 32-126.
const TIMES = [
  250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278,
  500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444,
  921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722,
  556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500,
  333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500,
  500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541,
];
const TIMES_BOLD = [
  250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278,
  500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 570, 570, 570, 500,
  930, 722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778, 667, 944, 722, 778,
  611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333, 278, 333, 581, 500,
  333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333, 556, 278, 833, 556, 500,
  556, 556, 444, 389, 333, 556, 500, 722, 500, 500, 444, 394, 220, 394, 520,
];
const TIMES_ITALIC = [
  250, 333, 420, 500, 500, 833, 778, 214, 333, 333, 500, 675, 250, 333, 250, 278,
  500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 675, 675, 675, 500,
  920, 611, 611, 667, 722, 611, 611, 722, 722, 333, 444, 667, 556, 833, 667, 722,
  611, 722, 611, 500, 556, 722, 611, 833, 611, 556, 556, 389, 278, 389, 422, 500,
  333, 500, 500, 444, 500, 444, 278, 500, 500, 278, 278, 444, 278, 722, 500, 500,
  500, 500, 389, 389, 278, 500, 444, 667, 444, 444, 389, 400, 275, 400, 541,
];
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const HELVETICA_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

const WIDTHS = {
  "Times-Roman": TIMES,
  "Times-Bold": TIMES_BOLD,
  "Times-Italic": TIMES_ITALIC,
  "Times-BoldItalic": TIMES_BOLD,
  Helvetica: HELVETICA,
  "Helvetica-Bold": HELVETICA_BOLD,
  "Helvetica-Oblique": HELVETICA,
  "Helvetica-BoldOblique": HELVETICA_BOLD,
};

const SPECIAL = new Map([
  ["\u2018", 0x91],
  ["\u2019", 0x92],
  ["\u201c", 0x93],
  ["\u201d", 0x94],
  ["\u2013", 0x96],
  ["\u2014", 0x97],
  ["\u2026", 0x85],
  ["\u00a0", 0x20],
  ["\u2022", 0x95],
  ["\u00ad", 0x2d],
  ["\u2011", 0x2d],
]);

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const TENS = { 20: "twenty", 30: "thirty", 40: "forty", 50: "fifty", 60: "sixty" };

function numberWord(value) {
  const n = Math.max(1, Math.min(99, Number(value) || 1));
  if (n < 20) return ONES[n];
  const tens = Math.floor(n / 10) * 10;
  const rest = n % 10;
  return rest ? `${TENS[tens]}-${ONES[rest]}` : TENS[tens];
}

const familyFor = (font) => (font === "sans" || font === "modern" ? "sans" : "serif");

function winAnsiBytes(value) {
  const bytes = [];
  for (const char of String(value ?? "")) {
    const code = char.codePointAt(0);
    if (code === 9 || code === 10 || code === 13) bytes.push(32);
    else if (code >= 32 && code <= 126) bytes.push(code);
    else if (SPECIAL.has(char)) bytes.push(SPECIAL.get(char));
    else if (code >= 160 && code <= 255) bytes.push(code);
    else bytes.push(63);
  }
  return bytes;
}

function pdfHex(value) {
  return `<${winAnsiBytes(value).map((byte) => byte.toString(16).padStart(2, "0")).join("")}>`;
}

function charWidth(char, family, style) {
  const base = FONT_BASE[family]?.[style] || FONT_BASE.serif.regular;
  const table = WIDTHS[base] || TIMES;
  const code = winAnsiBytes(char)[0] ?? 63;
  if (code >= 32 && code <= 126) return table[code - 32];
  if (code === 0x91 || code === 0x92) return 333;
  if (code === 0x93 || code === 0x94) return 444;
  if (code === 0x96) return 500;
  if (code === 0x97 || code === 0x85) return 1000;
  return 500;
}

function textWidth(value, family, style, size) {
  let width = 0;
  for (const char of String(value ?? "")) width += charWidth(char, family, style);
  return (width / 1000) * size;
}

function colour(value) {
  const raw = String(value || "#1b1830").replace("#", "");
  const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16) || 0;
  return `${((n >> 16) & 255) / 255} ${((n >> 8) & 255) / 255} ${(n & 255) / 255} rg`;
}

function parseRuns(value) {
  const source = String(value ?? "");
  const runs = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0;
  for (const match of source.matchAll(re)) {
    if (match.index > last) runs.push({ text: source.slice(last, match.index), style: "regular" });
    const token = match[0];
    if (token.startsWith("**")) runs.push({ text: token.slice(2, -2), style: "bold" });
    else runs.push({ text: token.slice(1, -1), style: "italic" });
    last = match.index + token.length;
  }
  if (last < source.length) runs.push({ text: source.slice(last), style: "regular" });
  return runs.length ? runs : [{ text: "", style: "regular" }];
}

function wrapRuns(value, maxWidth, family, size, firstWidth = maxWidth) {
  const items = [];
  for (const run of parseRuns(value)) {
    for (const part of run.text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (items.length && !items[items.length - 1].space) items.push({ space: true });
      } else {
        const previous = items[items.length - 1];
        if (previous && !previous.space) previous.segs.push({ text: part, style: run.style });
        else items.push({ space: false, segs: [{ text: part, style: run.style }] });
      }
    }
  }
  const spaceWidth = textWidth(" ", family, "regular", size);
  const lines = [];
  let segs = [];
  let width = 0;
  let hasWord = false;
  for (const item of items) {
    if (item.space) {
      if (hasWord) {
        segs.push({ text: " ", style: "regular" });
        width += spaceWidth;
      }
      continue;
    }
    const wordWidth = item.segs.reduce((sum, seg) => sum + textWidth(seg.text, family, seg.style, size), 0);
    const limit = lines.length === 0 ? firstWidth : maxWidth;
    if (hasWord && width + wordWidth > limit) {
      lines.push({ segs, width });
      segs = [];
      width = 0;
      hasWord = false;
    }
    if (hasWord) {
      segs.push({ text: " ", style: "regular" });
      width += spaceWidth;
    }
    segs.push(...item.segs);
    width += wordWidth;
    hasWord = true;
  }
  if (hasWord) lines.push({ segs, width });
  return lines;
}

function blocksOf(value) {
  const lines = String(value ?? "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) {
      blocks.push({ type: "paragraph", text: paragraph.join(" ").replace(/\s+/g, " ").trim() });
      paragraph = [];
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    if (/^#{1,3}\s+/.test(line)) {
      flush();
      blocks.push({ type: "heading", text: line.replace(/^#{1,3}\s+/, "") });
      continue;
    }
    if (/^(\*\s*){3,}$/.test(line) || /^---+\s*$/.test(line)) {
      flush();
      blocks.push({ type: "scene" });
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return blocks;
}

function trimSize(project) {
  if (project.trim === "custom") {
    const width = Math.round((Number(project.trimWidth) || 6) * 72);
    const height = Math.round((Number(project.trimHeight) || 9) * 72);
    return [width, height];
  }
  return PAGE_SIZES[project.trim] || PAGE_SIZES["6x9"];
}

function makeLayout(project, pageMap) {
  const [pageWidth, pageHeight] = trimSize(project);
  const marginX = Math.round(pageWidth * 0.14);
  const top = Math.round(pageHeight * 0.1);
  const bottom = Math.round(pageHeight * 0.09);
  const contentWidth = pageWidth - marginX * 2;
  const bodySize = Number(project.fontSize) || 11.5;
  const leading = bodySize * (Number(project.lineHeight) || 1.55);
  const bodyFamily = familyFor(project.bodyFont);
  const headingFamily = familyFor(project.headingFont);
  const ink = colour("#1d1b26");
  const accent = colour("#6b5a4e");
  const soft = "0.48 0.46 0.5 rg";

  const pages = [];
  const chapterPages = {};
  let current = null;
  let pageNo = 0;
  let y = 0;
  let runningChapter = "";

  const pushCommand = (command) => {
    if (current) current.commands.push(command);
  };

  const textAt = (value, x, baseline, size, family = bodyFamily, style = "regular", color = ink, spacing = 0) => {
    if (!value) return;
    const res = RES[family][style];
    pushCommand(
      `q ${color} BT /${res} ${size.toFixed(2)} Tf ${spacing.toFixed(2)} Tc 1 0 0 1 ${x.toFixed(2)} ${baseline.toFixed(2)} Tm ${pdfHex(value)} Tj ET Q`
    );
  };

  const centeredAt = (value, baseline, size, family, style, color, spacing = 0) => {
    const width = textWidth(value, family, style, size) + Math.max(0, String(value).length - 1) * spacing;
    textAt(value, (pageWidth - width) / 2, baseline, size, family, style, color, spacing);
  };

  const ruleAt = (x, baseline, width, color = "0.78 0.75 0.8 RG") => {
    pushCommand(`q ${color} 0.55 w ${x.toFixed(2)} ${baseline.toFixed(2)} m ${(x + width).toFixed(2)} ${baseline.toFixed(2)} l S Q`);
  };

  const addPage = ({ body = true, numbered = true, chapterStart = false, blank = false } = {}) => {
    const number = body && numbered ? (pageNo += 1) : null;
    current = { commands: [], body, numbered, chapterStart, number, width: pageWidth, height: pageHeight };
    pages.push(current);
    y = pageHeight - top - bodySize;
    if (!blank && body && numbered && project.pageNumbers) {
      centeredAt(String(number), bottom * 0.48, 8.5, bodyFamily, "regular", soft);
    }
    if (!blank && body && project.header && !chapterStart) {
      const bookTitle = project.headerText || project.title;
      const recto = (pages.length - 1) % 2 === 0;
      const header =
        project.headerStyle === "alternating" && recto && runningChapter ? runningChapter : bookTitle;
      centeredAt(String(header).toUpperCase(), pageHeight - top * 0.46, 7.6, bodyFamily, "regular", soft, 0.7);
    }
    return current;
  };

  const freshPage = () => {
    addPage({ body: true, numbered: true });
  };

  const ensure = (height, chapterStart = false) => {
    if (!current || y - height < bottom) addPage({ body: true, numbered: true, chapterStart });
  };

  const drawLine = (line, x, baseline, size, family = bodyFamily) => {
    let cursor = x;
    for (const seg of line.segs) {
      textAt(seg.text, cursor, baseline, size, family, seg.style, ink);
      cursor += textWidth(seg.text, family, seg.style, size);
    }
  };

  const drawCenteredWrapped = (value, baseline, size, family, style, maxWidth, lineHeight, color = ink) => {
    const lines = wrapRuns(value, maxWidth, family, size);
    let cursor = baseline;
    for (const line of lines) {
      const x = (pageWidth - line.width) / 2;
      let runX = x;
      for (const seg of line.segs) {
        textAt(seg.text, runX, cursor, size, family, seg.style, color);
        runX += textWidth(seg.text, family, seg.style, size);
      }
      cursor -= lineHeight;
    }
    return cursor;
  };

  const addParagraph = (value, options = {}) => {
    const clean = String(value ?? "").trim();
    if (!clean) return;
    const size = options.size || bodySize;
    const family = options.family || bodyFamily;
    const dropChar = clean.trimStart().match(/^[A-Za-zÀ-ÿ]/)?.[0] || "";
    const dropCap = Boolean(options.dropCap && dropChar);
    const dropSize = size * 3.05;
    const firstLineExtra = dropCap ? textWidth(dropChar, family, "bold", dropSize) + size * 0.12 : 0;
    const firstIndent = !dropCap && options.indent !== false && project.paragraph === "indent" && !options.first
      ? size * 1.15
      : 0;
    const lines = wrapRuns(clean, contentWidth, family, size, contentWidth - firstLineExtra);
    if (!lines.length) return;
    if (dropCap && lines[0]) {
      let remove = 1;
      for (const seg of lines[0].segs) {
        if (remove <= 0) break;
        const chars = [...seg.text];
        const take = Math.min(remove, chars.length);
        seg.text = chars.slice(take).join("");
        remove -= take;
      }
      if (lines[0].segs[0]) lines[0].segs[0].text = lines[0].segs[0].text.replace(/^\s+/, "");
      lines[0].width = lines[0].segs.reduce((sum, seg) => sum + textWidth(seg.text, family, seg.style, size), 0);
    }
    ensure(leading * 2);
    const baseline = y;
    if (dropCap) {
      textAt(dropChar, marginX, baseline + size * 0.06, dropSize, family, "bold", accent);
    }
    for (let i = 0; i < lines.length; i += 1) {
      if (y - leading < bottom) {
        addPage({ body: true, numbered: true });
      } else if (i === lines.length - 2 && y - leading * 2 < bottom) {
        // Keep the last two lines of a paragraph together: never strand one
        // line alone at the top of the next page.
        addPage({ body: true, numbered: true });
      }
      const x = i === 0 ? marginX + firstIndent + firstLineExtra : marginX;
      drawLine(lines[i], x, y, size, family);
      y -= leading;
    }
    if (project.paragraph === "spaced" || options.spaced) y -= size * 0.42;
  };

  const addSceneBreak = () => {
    ensure(leading * 2);
    if (project.sceneBreak === "line") {
      ruleAt(pageWidth / 2 - 24, y - bodySize * 0.4, 48, "0.7 0.68 0.72 RG");
      y -= leading * 1.45;
    } else if (project.sceneBreak === "asterisks") {
      centeredAt("* * *", y, bodySize, bodyFamily, "regular", soft, 1.8);
      y -= leading * 1.65;
    } else if (project.sceneBreak === "custom") {
      centeredAt(String(project.sceneBreakText || "* * *").slice(0, 12), y, bodySize, bodyFamily, "regular", soft, 1.4);
      y -= leading * 1.65;
    } else {
      y -= leading * 1.2;
    }
  };

  const addBlocks = (value, { frontMatter = false, dropCap = true } = {}) => {
    let firstParagraph = true;
    for (const block of blocksOf(value)) {
      if (block.type === "scene") {
        addSceneBreak();
        firstParagraph = false;
        continue;
      }
      if (block.type === "heading") {
        ensure(leading * 2);
        textAt(block.text, marginX, y, bodySize + 1.5, bodyFamily, "bold", ink);
        y -= leading * 1.45;
        firstParagraph = false;
        continue;
      }
      addParagraph(block.text, {
        first: firstParagraph,
        dropCap: firstParagraph && !frontMatter && dropCap && project.dropCap,
        indent: !frontMatter,
        spaced: frontMatter,
      });
      firstParagraph = false;
    }
  };

  const addTitlePage = () => {
    addPage({ body: false, numbered: false });
    y = pageHeight * 0.62;
    const titleSize = Math.max(23, Math.min(34, 34 - Math.max(0, project.title.length - 34) * 0.22));
    y = drawCenteredWrapped(project.title, y, titleSize, headingFamily, "bold", contentWidth, titleSize * 1.12, ink);
    if (project.subtitle) {
      y -= 7;
      y = drawCenteredWrapped(project.subtitle, y, 13, bodyFamily, "italic", contentWidth * 0.9, 18, soft);
    }
    y -= 22;
    ruleAt(pageWidth / 2 - 24, y, 48, "0.65 0.62 0.67 RG");
    y -= 21;
    if (project.author) {
      centeredAt(project.author.toUpperCase(), y, 10.5, bodyFamily, "regular", ink, 1.2);
    }
    if (project.publisher) {
      centeredAt(project.publisher, pageHeight * 0.16, 8.5, bodyFamily, "regular", soft);
    }
  };

  const addFrontSection = (section) => {
    if (!section.body.trim()) return;
    addPage({ body: false, numbered: false });
    if (section.type === "dedication") {
      const lines = wrapRuns(section.body, contentWidth * 0.8, bodyFamily, 13);
      let baseline = pageHeight * 0.55;
      for (const line of lines) {
        let x = (pageWidth - line.width) / 2;
        for (const seg of line.segs) {
          textAt(seg.text, x, baseline, 13, bodyFamily, "italic", soft);
          x += textWidth(seg.text, bodyFamily, "italic", 13);
        }
        baseline -= 20;
      }
      return;
    }
    y = pageHeight - top;
    if (section.title && section.type !== "copyright") {
      textAt(section.title, marginX, y, 18, headingFamily, "bold", ink);
      y -= 26;
    }
    addBlocks(section.body, { frontMatter: true });
  };

  const addToc = (entries) => {
    addPage({ body: false, numbered: false });
    y = pageHeight - top - 2;
    textAt("Contents", marginX, y, 22, headingFamily, "bold", ink);
    y -= 34;
    for (const entry of entries) {
      if (y - leading < bottom + 4) {
        addPage({ body: false, numbered: false });
        y = pageHeight - top;
      }
      const pageLabel = pageMap[entry.id] ? String(pageMap[entry.id]) : "";
      const pageLabelWidth = textWidth(pageLabel, bodyFamily, "regular", 9.5);
      let label = entry.title;
      while (label.length > 4 && textWidth(label, bodyFamily, "regular", 10.5) > contentWidth - pageLabelWidth - 22) {
        label = label.slice(0, -2);
      }
      if (label !== entry.title) label = `${label}…`;
      textAt(label, marginX, y, 10.5, bodyFamily, "regular", ink);
      if (pageLabel) {
        textAt(pageLabel, pageWidth - marginX - pageLabelWidth, y, 9.5, bodyFamily, "regular", soft);
        const start = marginX + textWidth(label, bodyFamily, "regular", 10.5) + 7;
        const end = pageWidth - marginX - pageLabelWidth - 7;
        if (end > start) ruleAt(start, y - 2, end - start, "0.82 0.8 0.84 RG");
      }
      y -= 20;
    }
  };

  // A recto opening keeps every chapter on the right-hand page; the blank
  // verso before it still counts towards the page numbering, like print.
  const startRecto = () => {
    if (!project.chapterRecto) return;
    if (pages.length % 2 === 0) return;
    addPage({ body: true, numbered: pageNo > 0, blank: true });
  };

  const addChapter = (section, number) => {
    runningChapter = section.title || "Untitled Chapter";
    startRecto();
    addPage({ body: true, numbered: true, chapterStart: true });
    chapterPages[section.id] = pageNo;
    y = pageHeight - top - 56;
    const align = project.headingAlign === "left" ? "left" : "center";
    if (project.chapterNumber) {
      const label = `CHAPTER ${numberWord(number).toUpperCase()}`;
      if (align === "center") centeredAt(label, y, 9.2, headingFamily, "bold", accent, 1.8);
      else textAt(label, marginX, y, 9.2, headingFamily, "bold", accent, 1.8);
      y -= 27;
    }
    const titleSize = 23;
    const lines = wrapRuns(section.title || "Untitled Chapter", contentWidth, headingFamily, titleSize);
    for (const line of lines) {
      let x = align === "center" ? (pageWidth - line.width) / 2 : marginX;
      for (const seg of line.segs) {
        textAt(seg.text, x, y, titleSize, headingFamily, "bold", ink);
        x += textWidth(seg.text, headingFamily, "bold", titleSize);
      }
      y -= titleSize * 1.08;
    }
    if (section.subtitle) {
      y -= 2;
      const subtitleLines = wrapRuns(section.subtitle, contentWidth * 0.9, bodyFamily, 12);
      for (const line of subtitleLines) {
        let x = align === "center" ? (pageWidth - line.width) / 2 : marginX;
        for (const seg of line.segs) {
          textAt(seg.text, x, y, 12, bodyFamily, "italic", soft);
          x += textWidth(seg.text, bodyFamily, "italic", 12);
        }
        y -= 17;
      }
    }
    if (project.rule) {
      y -= 8;
      ruleAt(align === "center" ? pageWidth / 2 - 24 : marginX, y, 48, "0.66 0.63 0.68 RG");
    }
    y -= 24;
    addBlocks(section.body);
  };

  const addBackSection = (section) => {
    if (!section.body.trim()) return;
    runningChapter = section.title || "Afterword";
    startRecto();
    addPage({ body: true, numbered: true, chapterStart: true });
    chapterPages[section.id] = pageNo;
    y = pageHeight - top - 20;
    textAt(section.title || "Afterword", marginX, y, 21, headingFamily, "bold", ink);
    y -= 28;
    if (project.rule) {
      ruleAt(marginX, y, 48, "0.66 0.63 0.68 RG");
      y -= 18;
    }
    if (section.type === "also-by") {
      for (const line of section.body.split(/\n/).map((item) => item.trim()).filter(Boolean)) {
        ensure(leading * 1.5);
        textAt(line, marginX, y, bodySize + 0.5, bodyFamily, "regular", ink);
        y -= leading * 1.3;
      }
      return;
    }
    addBlocks(section.body, { dropCap: false });
  };

  addTitlePage();
  const frontSections = project.sections.filter((section) => section.kind === "front");
  for (const section of frontSections) addFrontSection(section);
  const tocEntries = [
    ...project.sections.filter((section) => section.kind === "chapter"),
    ...project.sections.filter((section) => section.kind === "back" && section.body.trim()),
  ];
  addToc(tocEntries);
  let chapterNumber = 0;
  for (const section of project.sections) {
    if (section.kind !== "chapter") continue;
    chapterNumber += 1;
    addChapter(section, chapterNumber);
  }
  for (const section of project.sections) {
    if (section.kind !== "back") continue;
    addBackSection(section);
  }

  return { pages, chapterPages, width: pageWidth, height: pageHeight };
}

function serialize(project, layout) {
  // Index 0 is unused; objects 1 and 2 are reserved for the catalog and page tree.
  const objects = [null, "", ""];
  const addObject = (body) => {
    objects.push(body);
    return objects.length - 1;
  };
  const fontRefs = {};
  for (const family of ["serif", "sans"]) {
    for (const [style, base] of Object.entries(FONT_BASE[family])) {
      fontRefs[RES[family][style]] = addObject(
        `<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`
      );
    }
  }
  const pageRefs = [];
  for (const page of layout.pages) {
    const stream = page.commands.join("\n");
    const content = addObject(`<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`);
    const fontDict = Object.entries(fontRefs)
      .map(([name, ref]) => `/${name} ${ref} 0 R`)
      .join(" ");
    pageRefs.push(
      addObject(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Resources << /Font << ${fontDict} >> >> /Contents ${content} 0 R >>`
      )
    );
  }
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageRefs.map((ref) => `${ref} 0 R`).join(" ")}] /Count ${pageRefs.length} >>`;
  const subject = [project.description || "", project.isbn ? `ISBN ${project.isbn}` : ""].filter(Boolean).join(" · ");
  const keywords = [project.keywords || "", project.isbn || ""].filter(Boolean).join(", ");
  const info = addObject(
    `<< /Title ${pdfHex(project.title)} /Author ${pdfHex(project.author || "")} /Subject ${pdfHex(
      subject
    )} /Keywords ${pdfHex(keywords)} /Creator ${pdfHex("ClickCampaigns Book Builder")} /Producer ${pdfHex(
      "ClickCampaigns Book Builder"
    )} >>`
  );

  let output = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets = [];
  for (let i = 1; i < objects.length; i += 1) {
    offsets[i] = Buffer.byteLength(output, "latin1");
    output += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(output, "latin1");
  output += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i += 1) {
    output += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  output += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(output, "latin1");
}

export function renderBookPdf(project) {
  let map = {};
  let layout = makeLayout(project, map);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const next = layout.chapterPages;
    const unchanged =
      Object.keys(next).length === Object.keys(map).length &&
      Object.entries(next).every(([key, value]) => map[key] === value);
    if (unchanged) break;
    map = next;
    layout = makeLayout(project, map);
  }
  return serialize(project, layout);
}
