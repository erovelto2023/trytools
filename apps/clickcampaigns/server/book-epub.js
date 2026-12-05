// EPUB 3 writer for the book builder. The EPUB is a normal ZIP with XHTML
// chapters, a navigation document and a reflowable stylesheet.
import crypto from "node:crypto";
import { createZip } from "./zip.js";

const xmlEscape = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const inlineHtml = (value = "") => {
  const source = String(value);
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let out = "";
  let last = 0;
  for (const match of source.matchAll(re)) {
    out += xmlEscape(source.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) out += `<strong>${xmlEscape(token.slice(2, -2))}</strong>`;
    else out += `<em>${xmlEscape(token.slice(1, -1))}</em>`;
    last = match.index + token.length;
  }
  out += xmlEscape(source.slice(last));
  return out;
};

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

function bodyHtml(
  value,
  { chapter = false, dropCap = false, paragraph = "indent", sceneBreak = "asterisks", sceneBreakText = "* * *" } = {}
) {
  const blocks = blocksOf(value);
  let firstParagraph = true;
  return blocks
    .map((block) => {
      if (block.type === "scene") {
        if (sceneBreak === "blank") return '<div class="scene-space"></div>';
        if (sceneBreak === "line") return '<hr class="scene-rule" />';
        if (sceneBreak === "custom") return `<p class="scene-break">${xmlEscape(sceneBreakText)}</p>`;
        return '<p class="scene-break">* * *</p>';
      }
      if (block.type === "heading") return `<h2>${inlineHtml(block.text)}</h2>`;
      const classes = [];
      if (firstParagraph) classes.push("first");
      if (firstParagraph && chapter && dropCap) classes.push("dropcap");
      if (paragraph === "spaced") classes.push("spaced");
      firstParagraph = false;
      return `<p${classes.length ? ` class="${classes.join(" ")}"` : ""}>${inlineHtml(block.text)}</p>`;
    })
    .join("\n");
}

const bodyFontStack = (font) => {
  if (font === "sans") return '"Helvetica Neue", Helvetica, Arial, sans-serif';
  if (font === "modern") return '"Avenir Next", Avenir, "Segoe UI", Arial, sans-serif';
  if (font === "classic") return '"Times New Roman", Times, Georgia, serif';
  return 'Georgia, "Iowan Old Style", "Palatino Linotype", serif';
};

function navEntries(entries) {
  return entries
    .map((entry) => `<li><a href="${entry.href}">${xmlEscape(entry.label)}</a></li>`)
    .join("\n");
}

export function renderBookEpub(project) {
  const isbn = String(project.isbn || "").replace(/[^0-9Xx]/g, "");
  const identifier = isbn
    ? `urn:isbn:${isbn}`
    : `urn:uuid:${/^[0-9a-f-]{36}$/i.test(project.id) ? project.id : crypto.randomUUID()}`;
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const published = /^\d{4}-\d{2}-\d{2}$/.test(String(project.publicationDate || ""))
    ? project.publicationDate
    : new Date().toISOString().slice(0, 10);
  const subjects = String(project.keywords || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);
  const lang = project.language || "en";
  const bodyFont = bodyFontStack(project.bodyFont);
  const headingFont = bodyFontStack(project.headingFont);
  const accent = "#6b5a4e";
  const headingAlign = project.headingAlign === "left" ? "left" : "center";
  const files = [];
  const nav = [];

  const page = (title, body, className = "") =>
    `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${xmlEscape(lang)}" lang="${xmlEscape(lang)}">
<head>
  <meta charset="utf-8" />
  <title>${xmlEscape(title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body${className ? ` class="${className}"` : ""}>
${body}
</body>
</html>`;

  files.push({
    name: "OEBPS/titlepage.xhtml",
    data: page(
      project.title,
      `<div class="title-page">
  ${project.subtitle ? `<p class="series">${xmlEscape(project.subtitle)}</p>` : ""}
  <h1>${xmlEscape(project.title)}</h1>
  <hr class="title-rule" />
  ${project.author ? `<p class="author">${xmlEscape(project.author)}</p>` : ""}
  ${project.publisher ? `<p class="publisher">${xmlEscape(project.publisher)}</p>` : ""}
</div>`
    ),
  });
  nav.push({ href: "titlepage.xhtml", label: "Title Page" });

  const manifest = [
    { id: "nav", href: "nav.xhtml", media: "application/xhtml+xml", properties: "nav" },
    { id: "ncx", href: "toc.ncx", media: "application/x-dtbncx+xml" },
    { id: "css", href: "style.css", media: "text/css" },
    { id: "titlepage", href: "titlepage.xhtml", media: "application/xhtml+xml" },
  ];
  const spine = ["titlepage"];

  let frontNo = 0;
  let chapterNo = 0;
  let backNo = 0;
  for (const section of project.sections) {
    if (section.kind === "front") {
      if (!section.body.trim()) continue;
      frontNo += 1;
      const href = `front-${frontNo}.xhtml`;
      const id = `front-${frontNo}`;
      let inner;
      if (section.type === "dedication") {
        inner = `<section class="dedication">${bodyHtml(section.body, {
          paragraph: "spaced",
          sceneBreak: project.sceneBreak,
          sceneBreakText: project.sceneBreakText,
        })}</section>`;
      } else if (section.type === "copyright") {
        inner = `<section class="copyright">${bodyHtml(section.body, {
          paragraph: "spaced",
          sceneBreak: project.sceneBreak,
          sceneBreakText: project.sceneBreakText,
        })}</section>`;
      } else {
        inner = `<section class="frontmatter"><h1>${xmlEscape(section.title)}</h1>${bodyHtml(section.body, {
          paragraph: project.paragraph,
          sceneBreak: project.sceneBreak,
          sceneBreakText: project.sceneBreakText,
        })}</section>`;
      }
      files.push({ name: `OEBPS/${href}`, data: page(section.title || "Front Matter", inner) });
      manifest.push({ id, href, media: "application/xhtml+xml" });
      spine.push(id);
      nav.push({ href, label: section.title || "Front Matter" });
      continue;
    }

    if (section.kind === "chapter") {
      chapterNo += 1;
      const href = `chapter-${chapterNo}.xhtml`;
      const id = `chapter-${chapterNo}`;
      const number = chapterNo;
      const numberWord = numberLabel(number);
      const inner = `<section class="chapter" epub:type="chapter">
  <header class="chapter-head ${headingAlign}">
    ${project.chapterNumber ? `<p class="chapter-number">Chapter ${numberWord}</p>` : ""}
    <h1>${xmlEscape(section.title || "Untitled Chapter")}</h1>
    ${section.subtitle ? `<p class="chapter-subtitle">${xmlEscape(section.subtitle)}</p>` : ""}
    ${project.rule ? '<hr class="chapter-rule" />' : ""}
  </header>
  ${bodyHtml(section.body, {
    chapter: true,
    dropCap: project.dropCap,
    paragraph: project.paragraph,
    sceneBreak: project.sceneBreak,
    sceneBreakText: project.sceneBreakText,
  })}
</section>`;
      files.push({ name: `OEBPS/${href}`, data: page(section.title || `Chapter ${number}`, inner) });
      manifest.push({ id, href, media: "application/xhtml+xml" });
      spine.push(id);
      nav.push({ href, label: section.title || `Chapter ${number}` });
      continue;
    }

    if (section.kind === "back") {
      if (!section.body.trim()) continue;
      backNo += 1;
      const href = `back-${backNo}.xhtml`;
      const id = `back-${backNo}`;
      const inner = `<section class="backmatter"><h1>${xmlEscape(section.title || "Afterword")}</h1>${bodyHtml(
        section.body,
        { paragraph: project.paragraph, sceneBreak: project.sceneBreak, sceneBreakText: project.sceneBreakText }
      )}</section>`;
      files.push({ name: `OEBPS/${href}`, data: page(section.title || "Afterword", inner) });
      manifest.push({ id, href, media: "application/xhtml+xml" });
      spine.push(id);
      nav.push({ href, label: section.title || "Afterword" });
    }
  }

  const navDoc = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${xmlEscape(lang)}" lang="${xmlEscape(lang)}">
<head><meta charset="utf-8" /><title>Contents</title><link rel="stylesheet" type="text/css" href="style.css" /></head>
<body>
<nav epub:type="toc" id="toc">
  <h1>Contents</h1>
  <ol>
    ${navEntries(nav)}
  </ol>
</nav>
</body>
</html>`;

  const ncxPoints = nav
    .map(
      (entry, index) =>
        `<navPoint id="navPoint-${index + 1}" playOrder="${index + 1}"><navLabel><text>${xmlEscape(
          entry.label
        )}</text></navLabel><content src="${entry.href}" /></navPoint>`
    )
    .join("\n");

  const ncx = `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
<head>
  <meta name="dtb:uid" content="${xmlEscape(identifier)}" />
  <meta name="dtb:depth" content="1" />
  <meta name="dtb:totalPageCount" content="0" />
  <meta name="dtb:maxPageNumber" content="0" />
</head>
<docTitle><text>${xmlEscape(project.title)}</text></docTitle>
<navMap>
${ncxPoints}
</navMap>
</ncx>`;

  const manifestXml = manifest
    .map(
      (item) =>
        `<item id="${item.id}" href="${item.href}" media-type="${item.media}"${
          item.properties ? ` properties="${item.properties}"` : ""
        } />`
    )
    .join("\n    ");
  const spineXml = spine.map((id) => `<itemref idref="${id}" />`).join("\n    ");

  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId" xml:lang="${xmlEscape(lang)}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${xmlEscape(identifier)}</dc:identifier>
    <dc:title>${xmlEscape(project.title)}</dc:title>
    ${project.subtitle ? `<dc:title id="subtitle">${xmlEscape(project.subtitle)}</dc:title>` : ""}
    ${project.author ? `<dc:creator>${xmlEscape(project.author)}</dc:creator>` : ""}
    ${project.publisher ? `<dc:publisher>${xmlEscape(project.publisher)}</dc:publisher>` : ""}
    <dc:language>${xmlEscape(lang)}</dc:language>
    <dc:date>${xmlEscape(published)}</dc:date>
    ${project.description ? `<dc:description>${xmlEscape(project.description)}</dc:description>` : ""}
    ${subjects.map((subject) => `<dc:subject>${xmlEscape(subject)}</dc:subject>`).join("\n    ")}
    ${isbn ? `<meta property="dcterms:identifier">${xmlEscape(isbn)}</meta>` : ""}
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    ${manifestXml}
  </manifest>
  <spine toc="ncx">
    ${spineXml}
  </spine>
</package>`;

  const css = `@charset "utf-8";

html, body { margin: 0; padding: 0; }
body {
  font-family: ${bodyFont};
  color: #1d1b26;
  line-height: ${Number(project.lineHeight) || 1.55};
  padding: 5% 6%;
  -webkit-hyphens: auto;
  hyphens: auto;
}
h1, h2 { font-family: ${headingFont}; font-weight: 700; line-height: 1.15; }
h1 { font-size: 1.85em; margin: 0 0 0.7em; }
h2 { font-size: 1.18em; margin: 1.4em 0 0.55em; }
p { margin: 0; text-indent: ${project.paragraph === "spaced" ? "0" : "1.35em"}; orphans: 3; widows: 3; }
p.first { text-indent: 0; }
p.spaced { text-indent: 0; margin-bottom: 0.62em; }
p.dropcap::first-letter {
  float: left;
  font-family: ${headingFont};
  font-size: 3.15em;
  line-height: 0.82;
  padding: 0.03em 0.08em 0 0;
  color: ${accent};
}
.scene-break { text-align: center; text-indent: 0; letter-spacing: 0.35em; margin: 1.25em 0; color: #77717f; }
.scene-space { height: 1.2em; }
.scene-rule { border: 0; border-top: 1px solid #bdb7c3; width: 18%; margin: 1.3em auto; }
hr { border: 0; border-top: 1px solid #bdb7c3; }
.title-page { text-align: center; margin-top: 25%; }
.title-page .series { text-indent: 0; font-size: 0.86em; letter-spacing: 0.08em; text-transform: uppercase; color: #77717f; }
.title-page h1 { font-size: 2.6em; margin: 0.5em 0 0.2em; }
.title-page .title-rule { width: 18%; margin: 1.4em auto; }
.title-page .author { text-indent: 0; text-transform: uppercase; letter-spacing: 0.12em; font-size: 0.95em; }
.title-page .publisher { text-indent: 0; margin-top: 30%; font-size: 0.8em; color: #77717f; }
.chapter { page-break-before: always; }
.chapter-head { margin: 18% 0 2.4em; }
.chapter-head.center { text-align: center; }
.chapter-head.left { text-align: left; }
.chapter-number { text-indent: 0; text-transform: uppercase; letter-spacing: 0.2em; font-size: 0.72em; color: ${accent}; margin: 0 0 1.25em; font-weight: 700; }
.chapter-head h1 { margin: 0; }
.chapter-subtitle { text-indent: 0; font-style: italic; color: #77717f; margin-top: 0.5em; }
.chapter-rule { width: 15%; margin: 1.5em auto 0; }
.chapter-head.left .chapter-rule { margin-left: 0; }
.frontmatter, .backmatter { page-break-before: always; }
.frontmatter h1, .backmatter h1 { margin-top: 18%; }
.copyright { font-size: 0.82em; line-height: 1.6; }
.copyright p { text-indent: 0; margin-bottom: 0.7em; }
.dedication { margin-top: 35%; text-align: center; font-style: italic; }
.dedication p { text-indent: 0; }
`;

  files.push({ name: "OEBPS/nav.xhtml", data: navDoc });
  files.push({ name: "OEBPS/toc.ncx", data: ncx });
  files.push({ name: "OEBPS/style.css", data: css });
  files.push({ name: "OEBPS/content.opf", data: opf });

  const container = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`;

  return createZip([
    { name: "mimetype", data: "application/epub+zip", store: true },
    { name: "META-INF/container.xml", data: container },
    ...files.map((file) => ({ name: file.name, data: file.data })),
  ]);
}

function numberLabel(number) {
  const ones = [
    "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = { 20: "Twenty", 30: "Thirty", 40: "Forty", 50: "Fifty", 60: "Sixty" };
  const n = Math.max(1, Math.min(99, Number(number) || 1));
  if (n < 20) return ones[n - 1];
  const rest = n % 10;
  return `${tens[Math.floor(n / 10) * 10]}${rest ? `-${ones[rest - 1]}` : ""}`;
}

