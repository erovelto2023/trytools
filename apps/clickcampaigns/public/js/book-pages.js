/* Print-faithful pagination for the Book Builder.
   The geometry mirrors server/book-pdf.js — same trim sizes, margins, drop cap,
   chapter openings and front/back matter — so the pages on screen break exactly
   where the printed PDF breaks. Points are treated as pixels: a 6" × 9" page is
   432 × 648, which nothing but the browser zoom should change. */

import { esc, inline } from "./ui.js";

export const PAGE_SIZES = {
  "5x8": [360, 576],
  "5.25x8": [378, 576],
  "5.5x8.5": [396, 612],
  "6x9": [432, 648],
  "7x10": [504, 720],
};

export const FONT_STACKS = {
  serif: "Georgia, 'Iowan Old Style', 'Palatino Linotype', serif",
  classic: "'Times New Roman', Times, Georgia, serif",
  sans: "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif",
  modern: "'Avenir Next', Avenir, 'Segoe UI', Arial, sans-serif",
};

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const TENS = { 20: "twenty", 30: "thirty", 40: "forty", 50: "fifty", 60: "sixty" };

export function numberWord(value) {
  const n = Math.max(1, Math.min(99, Number(value) || 1));
  if (n < 20) return ONES[n];
  const tens = Math.floor(n / 10) * 10;
  const rest = n % 10;
  return rest ? `${TENS[tens]}-${ONES[rest]}` : TENS[tens];
}

export function pageSize(project) {
  if (project.trim === "custom") {
    const width = Math.round((Number(project.trimWidth) || 6) * 72);
    const height = Math.round((Number(project.trimHeight) || 9) * 72);
    return [width, height];
  }
  return PAGE_SIZES[project.trim] || PAGE_SIZES["6x9"];
}

export function geometry(project) {
  const [pw, ph] = pageSize(project);
  const mx = Math.round(pw * 0.14);
  const mt = Math.round(ph * 0.1);
  const mb = Math.round(ph * 0.09);
  const leading = (Number(project.fontSize) || 11.5) * (Number(project.lineHeight) || 1.55);
  // The PDF never draws a baseline less than one leading above the bottom
  // margin, so a printed page holds one line fewer than the bare type area.
  // Reserve that leading here and the pages break on the same line count.
  return { pw, ph, mx, mt, mb, cw: pw - mx * 2, ch: Math.round(ph - mt - mb - leading) };
}

export function pageVars(project, geom) {
  const fs = Number(project.fontSize) || 11.5;
  const lh = Number(project.lineHeight) || 1.55;
  return [
    `--bb-pw:${geom.pw}px`,
    `--bb-ph:${geom.ph}px`,
    `--bb-mx:${geom.mx}px`,
    `--bb-mt:${geom.mt}px`,
    `--bb-mb:${geom.mb}px`,
    `--bb-cw:${geom.cw}px`,
    `--bb-ch:${geom.ch}px`,
    `--bb-fs:${fs}px`,
    `--bb-lh:${lh}`,
    `--bb-body:${FONT_STACKS[project.bodyFont] || FONT_STACKS.serif}`,
    `--bb-head:${FONT_STACKS[project.headingFont] || FONT_STACKS.serif}`,
  ].join(";");
}

/* Collapse a raw block into a single displayable string, keeping a map back to
   the raw offsets so an edit on the page can be written back verbatim. */
export function collapse(raw) {
  const source = String(raw ?? "");
  const chars = [];
  const map = [];
  let index = 0;
  while (index < source.length) {
    if (/\s/.test(source[index])) {
      const start = index;
      while (index < source.length && /\s/.test(source[index])) index += 1;
      if (chars.length && index < source.length) {
        chars.push(" ");
        map.push(start);
      }
      continue;
    }
    chars.push(source[index]);
    map.push(index);
    index += 1;
  }
  return { text: chars.join(""), map };
}

/* Split a section body into paragraphs, headings and scene breaks, with the
   raw offsets of every block so edits can be patched into the original text. */
function parseBlocks(body) {
  const source = String(body ?? "").replace(/\r\n?/g, "\n");
  const lines = source.split("\n");
  const offsets = [];
  let cursor = 0;
  for (const line of lines) {
    offsets.push(cursor);
    cursor += line.length + 1;
  }
  const blocks = [];
  let group = null;

  const flush = () => {
    if (!group) return;
    const rawStart = offsets[group.start] + lines[group.start].search(/\S/);
    const rawEnd = offsets[group.end] + lines[group.end].length;
    const raw = source.slice(rawStart, rawEnd);
    const collapsed = collapse(raw);
    if (collapsed.text) blocks.push({ type: "p", text: collapsed.text, rawStart, rawEnd });
    group = null;
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      return;
    }
    if (/^(\*\s*){3,}$/.test(trimmed) || /^---+$/.test(trimmed)) {
      flush();
      blocks.push({ type: "scene" });
      return;
    }
    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      flush();
      const rawStart = offsets[index] + line.indexOf(heading[2]);
      const rawEnd = offsets[index] + line.length;
      const raw = source.slice(rawStart, rawEnd);
      const collapsed = collapse(raw);
      if (collapsed.text) blocks.push({ type: "heading", text: collapsed.text, rawStart, rawEnd });
      return;
    }
    if (!group) group = { start: index, end: index };
    else group.end = index;
  });
  flush();
  return blocks;
}

const inlineHtml = (value) => inline(esc(value));

/* Word boundaries with real offsets; regex match objects only expose .index. */
function wordSpans(text) {
  const spans = [];
  const pattern = /\S+/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    spans.push({ start: match.index, end: match.index + match[0].length });
  }
  return spans;
}

const sameMap = (a = {}, b = {}) => {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key) => a[key] === b[key]);
};

export function paginateBook(project, { pageMap = {} } = {}) {
  const geom = geometry(project);
  const fontSize = Number(project.fontSize) || 11.5;
  const lineHeight = Number(project.lineHeight) || 1.55;
  const lineH = fontSize * lineHeight;
  const sections = Array.isArray(project.sections) ? project.sections : [];
  const center = project.headingAlign === "left" ? "" : " center";

  const host = document.createElement("div");
  host.className = "bb-measure-host";
  host.setAttribute("aria-hidden", "true");
  const shell = document.createElement("div");
  shell.className = "bb-page bb-measure-page";
  shell.setAttribute("style", pageVars(project, geom));
  const flow = document.createElement("div");
  flow.className = "bb-page-flow";
  shell.appendChild(flow);
  host.appendChild(shell);
  document.body.appendChild(host);

  const avail = geom.ch;
  const pages = [];
  const chapterPages = {};
  const sectionPages = {};
  const tocRows = [];
  let current = null;
  let folio = 0;

  const overflows = () => flow.offsetHeight > avail + 0.6;
  const isEmpty = () =>
    !flow.children.length ||
    (flow.children.length === 1 && flow.firstElementChild.classList.contains("bb-opener-drop"));

  const finishPage = () => {
    if (current) current.children = Array.from(flow.childNodes);
  };

  const newPage = (spec = {}) => {
    finishPage();
    current = {
      index: pages.length,
      type: "body",
      label: "",
      numbered: false,
      opener: false,
      chapterStart: false,
      sectionId: null,
      runningHead: "",
      folio: null,
      blank: false,
      children: [],
      html: "",
      ...spec,
    };
    pages.push(current);
    flow.innerHTML = "";
    if (current.numbered) {
      folio += 1;
      current.folio = folio;
      if (!current.blank) {
        current.label = String(folio);
        if (project.header && !current.opener) {
          const bookTitle = project.headerText || project.title;
          if (project.headerStyle === "alternating") {
            // Recto carries the chapter, verso the book title.
            const section = sections.find((item) => item.id === current.sectionId);
            const chapterTitle = section?.title || bookTitle;
            current.runningHead = current.index % 2 === 0 ? chapterTitle : bookTitle;
          } else if (!current.runningHead) {
            current.runningHead = bookTitle;
          }
        }
      }
    }
    if (current.opener) {
      const drop = document.createElement("div");
      drop.className = "bb-opener-drop";
      flow.appendChild(drop);
    }
    return current;
  };

  const mark = (node, attrs) => {
    for (const [key, value] of Object.entries(attrs)) {
      if (value != null) node.setAttribute(key, String(value));
    }
    return node;
  };

  const element = (tag, className, html) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (html != null) node.innerHTML = html;
    return node;
  };

  const textNode = (section, block, text, start, end, options) => {
    const heading = block.type === "heading";
    const classes = [
      heading ? "bb-h3" : "bb-p",
      options.indent ? "first" : "",
      options.cap ? "bb-dropcap" : "",
      options.spaced && !heading ? "spaced" : "",
    ].filter(Boolean).join(" ");
    const node = element(heading ? "h3" : "p", classes, inlineHtml(text));
    return mark(node, {
      "data-edit-text": "",
      "data-sec": section.id,
      "data-bstart": block.rawStart,
      "data-bend": block.rawEnd,
      "data-start": start,
      "data-end": end,
    });
  };

  const fitWords = (section, block, text, start, options) => {
    const words = wordSpans(text);
    if (words.length < 2) return 0;
    let lo = 0;
    let hi = words.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      const end = words[mid - 1].end;
      const node = textNode(section, block, text.slice(0, end), start, start + end, options);
      flow.appendChild(node);
      const fits = !overflows();
      flow.removeChild(node);
      if (fits) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };

  /* Widow/orphan control: a page must not end with a single line of a
     paragraph, and a paragraph must not leave a single line over. */
  const keepLinesTogether = (section, block, text, start, split, options) => {
    const words = wordSpans(text);
    let take = Math.min(split, words.length - 1);
    while (take > 0) {
      const headEnd = words[take - 1].end;
      const tailStart = words[take].start;
      const head = textNode(section, block, text.slice(0, headEnd), start, start + headEnd, options);
      const tail = textNode(section, block, text.slice(tailStart), start + tailStart, start + text.length, {
        ...options,
        indent: true,
        cap: false,
      });
      flow.appendChild(head);
      flow.appendChild(tail);
      const headLines = head.offsetHeight / lineH;
      const tailLines = tail.offsetHeight / lineH;
      flow.removeChild(head);
      flow.removeChild(tail);
      if (headLines >= 1.5 && tailLines >= 1.5) return take;
      take -= 1;
    }
    return 0;
  };

  const placeText = (section, block, options) => {
    let text = block.text;
    let start = 0;
    let indent = options.indent;
    let cap = options.cap;
    let guard = 0;

    while (text && guard < 400) {
      guard += 1;
      const node = textNode(section, block, text, start, start + text.length, {
        indent,
        cap,
        spaced: options.spaced,
      });
      flow.appendChild(node);
      if (!overflows()) return;
      flow.removeChild(node);

      const room = avail - flow.offsetHeight;
      let split = room >= lineH * 2
        ? fitWords(section, block, text, start, { indent, cap, spaced: options.spaced })
        : 0;
      if (split > 0) {
        split = keepLinesTogether(section, block, text, start, split, { indent, cap, spaced: options.spaced });
      }

      if (split <= 0) {
        if (isEmpty()) {
          flow.appendChild(node);
          return;
        }
        options.continuePage();
        indent = true;
        cap = false;
        continue;
      }

      const words = wordSpans(text);
      const cut = words[split - 1].end;
      flow.appendChild(
        textNode(section, block, text.slice(0, cut), start, start + cut, {
          indent,
          cap,
          spaced: options.spaced,
        })
      );
      start += words[split].start;
      text = text.slice(words[split].start);
      options.continuePage();
      indent = true;
      cap = false;
    }
  };

  const placeScene = (continuePage) => {
    if (isEmpty()) return;
    const mode = ["asterisks", "line", "blank", "custom"].includes(project.sceneBreak)
      ? project.sceneBreak
      : "asterisks";
    const label =
      mode === "asterisks"
        ? "* * *"
        : mode === "custom"
          ? String(project.sceneBreakText || "* * *").slice(0, 12)
          : "";
    const node = element("div", `bb-scene bb-scene-${mode}`, label ? esc(label) : "");
    flow.appendChild(node);
    if (overflows()) {
      flow.removeChild(node);
      continuePage();
    }
  };

  const bodyFlow = (section, options = {}) => {
    const numbered = options.numbered !== false;
    const spaced = Boolean(options.spaced) || project.paragraph === "spaced";
    const continuePage = () => newPage({ sectionId: section.id, numbered });
    let first = true;
    for (const block of parseBlocks(section.body)) {
      if (block.type === "scene") {
        placeScene(continuePage);
        first = false;
        continue;
      }
      placeText(section, block, {
        indent: first,
        cap: first && Boolean(options.dropCap),
        spaced,
        continuePage,
      });
      first = false;
    }
  };

  const titlePage = () => {
    newPage({ type: "title", numbered: false });
    flow.innerHTML = `
      <div class="bb-titlepage">
        <div class="bb-tp-block">
          ${project.subtitle ? `<p class="bb-tp-series">${esc(project.subtitle)}</p>` : ""}
          <h1 class="bb-tp-title">${esc(project.title)}</h1>
          <hr class="bb-tp-rule" />
          ${project.author ? `<p class="bb-tp-author">${esc(project.author.toUpperCase())}</p>` : ""}
        </div>
        ${project.publisher ? `<p class="bb-tp-publisher">${esc(project.publisher)}</p>` : ""}
      </div>`;
    finishPage();
  };

  const frontFlow = (section) => {
    if (!String(section.body || "").trim()) return;
    newPage({ type: "front", sectionId: section.id, numbered: false });
    sectionPages[section.id] = current.index;
    if (section.type === "dedication") {
      flow.innerHTML = `<div class="bb-dedication">${esc(section.body)}</div>`;
      finishPage();
      return;
    }
    if (section.title && section.type !== "copyright") {
      const title = element("h2", "bb-front-title");
      mark(title, { "data-edit-title": section.id });
      title.textContent = section.title;
      flow.appendChild(title);
    }
    bodyFlow(section, { spaced: true, numbered: false });
    finishPage();
  };

  const tocFlow = () => {
    const entries = [
      ...sections.filter((section) => section.kind === "chapter"),
      ...sections.filter((section) => section.kind === "back" && String(section.body || "").trim()),
    ];
    if (!entries.length) return;
    const addHeading = () => flow.appendChild(element("h2", "bb-toc-head", "Contents"));
    newPage({ type: "toc", numbered: false });
    addHeading();
    for (const entry of entries) {
      const row = element(
        "div",
        "bb-toc-row",
        `<span class="bb-toc-title">${esc(entry.title || "Untitled")}</span>` +
          `<span class="bb-toc-dots"></span>` +
          `<span class="bb-toc-page">${esc(pageMap[entry.id] || "")}</span>`
      );
      flow.appendChild(row);
      // Check after appending: a row that would hang over the bottom of the
      // page moves whole to the next one instead of being clipped in half.
      if (overflows()) {
        flow.removeChild(row);
        newPage({ type: "toc", numbered: false });
        flow.appendChild(row);
      }
      tocRows.push({ node: row, id: entry.id });
    }
    finishPage();
  };

  // With recto openings the printed book always starts a chapter on the
  // right-hand page, so a blank verso is inserted when the spread would put it
  // on the left. Blank pages still count towards the page numbering.
  const startRecto = () => {
    if (!project.chapterRecto) return;
    if (pages.length % 2 === 0) return;
    newPage({ type: "blank", blank: true, numbered: folio > 0 });
  };

  const chapterFlow = (section, number) => {
    startRecto();
    newPage({ type: "chapter", sectionId: section.id, numbered: true, opener: true, chapterStart: true });
    sectionPages[section.id] = current.index;
    chapterPages[section.id] = String(current.folio || "");
    if (project.chapterNumber) {
      flow.appendChild(element("div", `bb-kicker${center}`, `Chapter ${numberWord(number)}`));
    }
    const title = element("h2", `bb-chapter-title${center}`);
    mark(title, { "data-edit-title": section.id });
    title.textContent = section.title || "Untitled Chapter";
    flow.appendChild(title);
    if (section.subtitle) {
      const subtitle = element("p", `bb-chapter-sub${center}`);
      mark(subtitle, { "data-edit-subtitle": section.id });
      subtitle.textContent = section.subtitle;
      flow.appendChild(subtitle);
    }
    if (project.rule) flow.appendChild(element("hr", "bb-chapter-rule"));
    flow.appendChild(element("div", "bb-opener-gap"));
    bodyFlow(section, { dropCap: project.dropCap });
    finishPage();
  };

  const backFlow = (section) => {
    if (!String(section.body || "").trim()) return;
    startRecto();
    newPage({ type: "back", sectionId: section.id, numbered: true, chapterStart: true });
    sectionPages[section.id] = current.index;
    chapterPages[section.id] = String(current.folio || "");
    const title = element("h2", "bb-back-title");
    mark(title, { "data-edit-title": section.id });
    title.textContent = section.title || "Afterword";
    flow.appendChild(title);
    if (project.rule) flow.appendChild(element("hr", "bb-chapter-rule left"));
    bodyFlow(section, { dropCap: section.type !== "also-by" && project.dropCap });
    finishPage();
  };

  titlePage();
  for (const section of sections.filter((item) => item.kind === "front")) frontFlow(section);
  tocFlow();
  let chapterNumber = 0;
  for (const section of sections.filter((item) => item.kind === "chapter")) {
    chapterNumber += 1;
    chapterFlow(section, chapterNumber);
  }
  for (const section of sections.filter((item) => item.kind === "back")) backFlow(section);

  for (const entry of tocRows) {
    if (sectionPages[entry.id] != null) entry.node.setAttribute("data-goto-page", String(sectionPages[entry.id]));
  }
  for (const page of pages) page.html = page.children.map((node) => node.outerHTML).join("");

  host.remove();
  return { pages, chapterPages, sectionPages, geometry: geom, pageMap };
}

/* The table of contents needs the chapter page numbers, and adding a digit can
   in principle move a page, so repeat until the map settles (as the PDF does). */
export function paginateStable(project, initialMap = {}) {
  let map = initialMap || {};
  let result = paginateBook(project, { pageMap: map });
  for (let pass = 0; pass < 3; pass += 1) {
    if (sameMap(result.chapterPages, map)) return result;
    map = result.chapterPages;
    result = paginateBook(project, { pageMap: map });
  }
  return result;
}

export function pageMarkup(page, project, geom) {
  const classes = ["bb-page", `bb-page-${page.type}`];
  if (page.opener) classes.push("bb-page-opener");
  if (page.blank) classes.push("bb-page-blank");
  if (project.headingAlign === "left") classes.push("bb-align-left");
  const head = page.runningHead && project.header
    ? `<div class="bb-runhead">${esc(page.runningHead)}</div>`
    : "";
  const folio = page.label && project.pageNumbers ? `<div class="bb-folio">${esc(page.label)}</div>` : "";
  return `<article class="${classes.join(" ")}" style="${pageVars(project, geom)}" data-page-index="${page.index}">
    ${head}
    <div class="bb-page-flow">${page.html}</div>
    ${folio}
  </article>`;
}
