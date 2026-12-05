// Word (.docx) export for the book builder.
// Builds a normal WordprocessingML package with real styles (so the navigation
// pane, headings and page breaks work), the trim size as page geometry, and
// mirrored margins for a printed book. No dependencies.
import { createZip } from "./zip.js";

const XML_ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const xml = (value) =>
  String(value ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);

const FONT_FACES = {
  serif: "Georgia",
  classic: "Times New Roman",
  sans: "Arial",
  modern: "Segoe UI",
};

const TRIM_INCHES = {
  "5x8": [5, 8],
  "5.25x8": [5.25, 8],
  "5.5x8.5": [5.5, 8.5],
  "6x9": [6, 9],
  "7x10": [7, 10],
};

const clamp = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

const twip = (inches) => Math.round(inches * 1440);

const faceFor = (key) => FONT_FACES[key] || FONT_FACES.serif;

const ONES = [
  "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = { 20: "Twenty", 30: "Thirty", 40: "Forty", 50: "Fifty", 60: "Sixty" };

function numberLabel(number) {
  const n = Math.max(1, Math.min(99, Number(number) || 1));
  if (n < 20) return ONES[n - 1];
  const rest = n % 10;
  return `${TENS[Math.floor(n / 10) * 10]}${rest ? `-${ONES[rest - 1]}` : ""}`;
}

/* ------------------------------------------------------------------- inline */

const INLINE = /(\*\*[^*]+\*\*|\*[^*\n]+\*)/g;

function inline(text, { bold = false, italic = false } = {}) {
  const source = String(text ?? "");
  const pieces = [];
  let last = 0;
  for (const match of source.matchAll(INLINE)) {
    if (match.index > last) pieces.push({ text: source.slice(last, match.index), bold, italic });
    const token = match[0];
    if (token.startsWith("**")) pieces.push({ text: token.slice(2, -2), bold: true, italic });
    else pieces.push({ text: token.slice(1, -1), bold, italic: true });
    last = match.index + token.length;
  }
  if (last < source.length) pieces.push({ text: source.slice(last), bold, italic });
  return pieces
    .filter((piece) => piece.text)
    .map((piece) => {
      const props = `${piece.bold ? "<w:b/>" : ""}${piece.italic ? "<w:i/>" : ""}`;
      return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}<w:t xml:space="preserve">${xml(
        piece.text
      )}</w:t></w:r>`;
    })
    .join("");
}

const para = (content, { style, align, keepNext = false, pageBreak = false, border = false } = {}) => {
  const props = [
    style ? `<w:pStyle w:val="${style}"/>` : "",
    keepNext ? "<w:keepNext/>" : "",
    pageBreak ? "<w:pageBreakBefore/>" : "",
    border
      ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="B9B4C0"/></w:pBdr><w:ind w:left="2520" w:right="2520"/>'
      : "",
    align ? `<w:jc w:val="${align}"/>` : "",
  ].join("");
  return `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ""}${content}</w:p>`;
};

/* ------------------------------------------------------------------- blocks */

function blocksOf(value) {
  const blocks = [];
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) {
      blocks.push({ type: "paragraph", text: paragraph.join(" ").replace(/\s+/g, " ").trim() });
      paragraph = [];
    }
  };
  for (const raw of String(value ?? "").replace(/\r\n/g, "\n").split("\n")) {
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

function sceneXml(project) {
  if (project.sceneBreak === "blank") return '<w:p><w:pPr><w:pStyle w:val="SceneBreak"/></w:pPr></w:p>';
  const text =
    project.sceneBreak === "line" ? "— — —" : project.sceneBreak === "custom" ? project.sceneBreakText || "* * *" : "* * *";
  return para(inline(text), { style: "SceneBreak" });
}

function bodyXml(body, project, { chapter = false, firstNoIndent = false } = {}) {
  const spaced = project.paragraph === "spaced";
  let first = true;
  return blocksOf(body)
    .map((block) => {
      if (block.type === "scene") return sceneXml(project);
      if (block.type === "heading") return para(inline(block.text), { style: "Heading2" });
      const style = spaced ? "BodySpaced" : first && firstNoIndent ? "BodyFirst" : "Body";
      first = false;
      return para(inline(block.text), { style });
    })
    .join("");
}

/* ------------------------------------------------------------------ package */

function buildStyles(project) {
  const bodyFace = faceFor(project.bodyFont);
  const headingFace = faceFor(project.headingFont);
  const size = Math.round((Number(project.fontSize) || 11.5) * 2);
  const line = Math.round((Number(project.lineHeight) || 1.55) * 240);
  const centered = project.headingAlign !== "left" ? "center" : "left";

  const style = (id, name, { basedOn = "Normal", next = "", pPr = "", rPr = "", qFormat = true } = {}) =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${
      basedOn ? `<w:basedOn w:val="${basedOn}"/>` : ""
    }${next ? `<w:next w:val="${next}"/>` : ""}${qFormat ? "<w:qFormat/>" : ""}${
      pPr ? `<w:pPr>${pPr}</w:pPr>` : ""
    }${rPr ? `<w:rPr>${rPr}</w:rPr>` : ""}</w:style>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr><w:rFonts w:ascii="${bodyFace}" w:hAnsi="${bodyFace}" w:cs="${bodyFace}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="${line}" w:lineRule="auto"/><w:widowControl/></w:pPr></w:pPrDefault>
  </w:docDefaults>
  ${style("Normal", "Normal", { basedOn: "", pPr: '<w:spacing w:after="0" w:line="' + line + '" w:lineRule="auto"/>' })}
  ${style("Body", "Body", {
    pPr: '<w:spacing w:after="0"/><w:ind w:firstLine="288"/><w:jc w:val="both"/>',
    next: "Body",
  })}
  ${style("BodyFirst", "Body First", { pPr: '<w:ind w:firstLine="0"/><w:jc w:val="both"/>', next: "Body" })}
  ${style("BodySpaced", "Body Spaced", { pPr: '<w:spacing w:after="140"/><w:ind w:firstLine="0"/><w:jc w:val="both"/>' })}
  ${style("SceneBreak", "Scene Break", {
    pPr: '<w:spacing w:before="200" w:after="200"/><w:ind w:firstLine="0"/><w:jc w:val="center"/>',
    rPr: '<w:color w:val="77717F"/>',
  })}
  ${style("Heading1", "heading 1", {
    pPr: `<w:keepNext/><w:pageBreakBefore/><w:spacing w:before="0" w:after="200"/><w:jc w:val="${centered}"/><w:outlineLvl w:val="0"/>`,
    rPr: `<w:rFonts w:ascii="${headingFace}" w:hAnsi="${headingFace}"/><w:b/><w:sz w:val="44"/><w:szCs w:val="44"/>`,
    next: "BodyFirst",
  })}
  ${style("Heading2", "heading 2", {
    pPr: '<w:keepNext/><w:spacing w:before="240" w:after="100"/><w:jc w:val="left"/><w:outlineLvl w:val="1"/>',
    rPr: `<w:rFonts w:ascii="${headingFace}" w:hAnsi="${headingFace}"/><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/>`,
    next: "Body",
  })}
  ${style("FrontHeading", "Front Matter Heading", {
    pPr: `<w:keepNext/><w:pageBreakBefore/><w:spacing w:before="0" w:after="240"/><w:jc w:val="${centered}"/><w:outlineLvl w:val="0"/>`,
    rPr: `<w:rFonts w:ascii="${headingFace}" w:hAnsi="${headingFace}"/><w:b/><w:sz w:val="36"/><w:szCs w:val="36"/>`,
    next: "BodyFirst",
  })}
  ${style("ChapterNumber", "Chapter Number", {
    pPr: `<w:keepNext/><w:spacing w:after="180"/><w:jc w:val="${centered}"/>`,
    rPr: '<w:b/><w:smallCaps/><w:color w:val="6B5A4E"/><w:spacing w:val="40"/><w:sz w:val="18"/>',
  })}
  ${style("ChapterSubtitle", "Chapter Subtitle", { pPr: '<w:spacing w:after="120"/><w:jc w:val="center"/>', rPr: "<w:i/>" })}
  ${style("Title", "Title", {
    pPr: '<w:spacing w:before="2400" w:after="240"/><w:jc w:val="center"/>',
    rPr: `<w:rFonts w:ascii="${headingFace}" w:hAnsi="${headingFace}"/><w:b/><w:sz w:val="60"/><w:szCs w:val="60"/>`,
  })}
  ${style("Subtitle", "Subtitle", { pPr: '<w:spacing w:after="200"/><w:jc w:val="center"/>', rPr: '<w:i/><w:sz w:val="28"/>' })}
  ${style("TitleRule", "Title Rule", { pPr: '<w:spacing w:before="120" w:after="240"/><w:jc w:val="center"/>', rPr: '<w:sz w:val="8"/>' })}
  ${style("Author", "Author", {
    pPr: '<w:spacing w:after="240"/><w:jc w:val="center"/>',
    rPr: `<w:rFonts w:ascii="${headingFace}" w:hAnsi="${headingFace}"/><w:smallCaps/><w:spacing w:val="30"/><w:sz w:val="24"/>`,
  })}
  ${style("Publisher", "Publisher", { pPr: '<w:spacing w:before="1600"/><w:jc w:val="center"/>', rPr: '<w:color w:val="77717F"/><w:sz w:val="16"/>' })}
  ${style("Copyright", "Copyright", { pPr: '<w:spacing w:after="140"/><w:ind w:firstLine="0"/>', rPr: '<w:sz w:val="17"/>' })}
  ${style("Dedication", "Dedication", {
    pPr: '<w:spacing w:before="3600" w:after="200"/><w:jc w:val="center"/>',
    rPr: "<w:i/>",
  })}
  ${style("Header", "header", { pPr: '<w:spacing w:after="0"/><w:jc w:val="center"/>', rPr: '<w:smallCaps/><w:color w:val="77717F"/><w:spacing w:val="20"/><w:sz w:val="15"/>' })}
  ${style("Footer", "footer", { pPr: '<w:spacing w:after="0"/><w:jc w:val="center"/>', rPr: '<w:sz w:val="18"/>' })}
</w:styles>`;
}

export function renderBookDocx(project) {
  const custom = project.trim === "custom";
  const [width, height] = custom
    ? [clamp(project.trimWidth, 3, 12, 6), clamp(project.trimHeight, 4, 15, 9)]
    : TRIM_INCHES[project.trim] || [6, 9];
  const gutter = width >= 6.5 ? 0.2 : 0.125;
  const inside = width >= 7 ? 0.85 : 0.75;
  const marginTop = height >= 9 ? 0.8 : 0.7;

  const title = String(project.title || "Untitled book");
  const chapters = project.sections.filter((section) => section.kind === "chapter");
  const parts = [];

  /* title page */
  parts.push(para(inline(title), { style: "Title" }));
  if (project.subtitle) parts.push(para(inline(project.subtitle), { style: "Subtitle" }));
  parts.push(para("", { style: "TitleRule", border: true }));
  if (project.author) parts.push(para(inline(project.author), { style: "Author" }));
  if (project.publisher) parts.push(para(inline(project.publisher), { style: "Publisher" }));

  /* front matter */
  for (const section of project.sections) {
    if (section.kind !== "front") continue;
    if (section.type !== "copyright" && !String(section.body || "").trim()) continue;
    if (section.type === "copyright") {
      parts.push(para(inline(section.title || "Copyright"), { style: "FrontHeading" }));
      for (const block of String(section.body || "").split(/\n{2,}/)) {
        if (block.trim()) parts.push(para(inline(block.replace(/\s*\n\s*/g, " ")), { style: "Copyright" }));
      }
      continue;
    }
    if (section.type === "dedication") {
      parts.push(para(inline(section.title || "Dedication"), { style: "FrontHeading" }));
      parts.push(bodyXml(section.body, project, { firstNoIndent: true }).replace(/w:val="Body"/g, 'w:val="Dedication"').replace(/w:val="BodyFirst"/g, 'w:val="Dedication"'));
      continue;
    }
    parts.push(para(inline(section.title || "Front Matter"), { style: "FrontHeading" }));
    parts.push(bodyXml(section.body, project, { firstNoIndent: true }));
  }

  /* chapters */
  for (const [index, section] of chapters.entries()) {
    if (project.chapterNumber) {
      parts.push(para(inline(`Chapter ${numberLabel(index + 1)}`), { style: "ChapterNumber" }));
    }
    parts.push(para(inline(section.title || `Chapter ${index + 1}`), { style: "Heading1" }));
    if (section.subtitle) parts.push(para(inline(section.subtitle), { style: "ChapterSubtitle" }));
    if (project.rule) parts.push(para("", { style: "TitleRule", border: true }));
    parts.push(bodyXml(section.body, project, { chapter: true, firstNoIndent: true }));
  }

  /* back matter */
  for (const section of project.sections) {
    if (section.kind !== "back" || !String(section.body || "").trim()) continue;
    parts.push(para(inline(section.title || "Afterword"), { style: "FrontHeading" }));
    parts.push(bodyXml(section.body, project, { firstNoIndent: true }));
  }

  const headerText = String(project.headerText || title).trim();
  const header = project.header
    ? `<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${para(
        inline(headerText),
        { style: "Header" }
      )}</w:hdr>`
    : `<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:pStyle w:val="Header"/></w:pPr></w:p></w:hdr>`;
  const footer = `<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${para(
    `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`,
    { style: "Footer" }
  )}</w:ftr>`;

  const sectPr = [
    '<w:sectPr>',
    '<w:headerReference w:type="default" r:id="rId3"/>',
    '<w:footerReference w:type="default" r:id="rId4"/>',
    `<w:pgSz w:w="${twip(width)}" w:h="${twip(height)}"/>`,
    `<w:pgMar w:top="${twip(marginTop)}" w:right="${twip(0.6)}" w:bottom="${twip(marginTop)}" w:left="${twip(
      inside
    )}" w:header="${twip(0.45)}" w:footer="${twip(0.45)}" w:gutter="${twip(gutter)}"/>`,
    '<w:cols w:space="720"/>',
    "<w:titlePg/>",
    '<w:docGrid w:linePitch="360"/>',
    "</w:sectPr>",
  ].join("");

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<w:body>${parts.join("")}${sectPr}</w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

  const documentRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`;

  const settings = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:zoom w:percent="100"/>
<w:mirrorMargins/>
<w:defaultTabStop w:val="720"/>
<w:compat/>
</w:settings>`;

  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${xml(title)}</dc:title>
<dc:subject>${xml(project.description || "")}</dc:subject>
<dc:creator>${xml(project.author || "")}</dc:creator>
<cp:keywords>${xml(project.keywords || "")}</cp:keywords>
<cp:lastModifiedBy>ClickCampaigns</cp:lastModifiedBy>
<dcterms:created xsi:type="dcterms:W3CDTF">${modified}</dcterms:created>
<dcterms:modified xsi:type="dcterms:W3CDTF">${modified}</dcterms:modified>
</cp:coreProperties>`;

  const app = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>ClickCampaigns Book Builder</Application></Properties>`;

  return createZip([
    { name: "[Content_Types].xml", data: contentTypes },
    { name: "_rels/.rels", data: rootRels },
    { name: "word/document.xml", data: document },
    { name: "word/_rels/document.xml.rels", data: documentRels },
    { name: "word/styles.xml", data: buildStyles(project) },
    { name: "word/settings.xml", data: settings },
    { name: "word/header1.xml", data: header },
    { name: "word/footer1.xml", data: footer },
    { name: "docProps/core.xml", data: core },
    { name: "docProps/app.xml", data: app },
  ]);
}
