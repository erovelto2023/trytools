// Export helpers: campaign ZIP bundles and Word (.docx) files.
// Both are generated on demand; nothing is written next to the deliverables.
import { createZip } from "./zip.js";
import { listDeliverables, readDeliverable } from "./store.js";
import { buildBrief } from "./orchestrator.js";

const slugify = (value, fallback = "campaign") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || fallback;

export const bundleName = (campaign) => `${slugify(campaign.name)}-${String(campaign.id).slice(0, 8)}`;

/* --------------------------------------------------------------------- docx */

const XML_ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const xml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);

// Strip the Markdown that Word has no equivalent for, keeping the words.
const plain = (line) =>
  String(line)
    .replace(/<[^>]+>/g, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|\W)[*_]([^*_]+)[*_]/g, "$1$2")
    .replace(/^#{1,6}\s+/, "")
    .replace(/^>\s?/, "")
    .trim();

const run = (text, { bold = false, size = 22, mono = false } = {}) => {
  if (!text) return "";
  const props = [
    mono ? '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>' : "",
    bold ? "<w:b/>" : "",
    size ? `<w:sz w:val="${size}"/>` : "",
  ].join("");
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}<w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
};

const paragraph = (content, { after = 120, indent = 0 } = {}) =>
  `<w:p><w:pPr><w:spacing w:before="0" w:after="${after}"/>${
    indent ? `<w:ind w:left="${indent}"/>` : ""
  }</w:pPr>${content}</w:p>`;

function markdownToBody(markdown) {
  const paragraphs = [];
  let inCode = false;

  for (const rawLine of String(markdown || "").replace(/\r\n/g, "\n").split("\n")) {
    const line = rawLine.replace(/\t/g, "    ");
    if (/^\s*```/.test(line)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      paragraphs.push(paragraph(run(line || " ", { mono: true, size: 18 }), { after: 0 }));
      continue;
    }
    if (!line.trim()) {
      paragraphs.push(paragraph("", { after: 60 }));
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const size = [44, 36, 30, 26, 24, 24][level - 1];
      paragraphs.push(paragraph(run(plain(heading[2]), { bold: true, size }), { after: 140 }));
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      paragraphs.push(paragraph(run("────────────────────────", { size: 18 }), { after: 120 }));
      continue;
    }
    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    if (bullet) {
      paragraphs.push(paragraph(run(`• ${plain(bullet[1])}`), { after: 60, indent: 360 }));
      continue;
    }
    const numbered = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (numbered) {
      paragraphs.push(paragraph(run(`${numbered[1]}. ${plain(numbered[2])}`), { after: 60, indent: 360 }));
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
      if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) continue;
      paragraphs.push(paragraph(run(cells.map(plain).join("  |  "), { size: 19, mono: true }), { after: 40 }));
      continue;
    }
    paragraphs.push(paragraph(run(plain(line))));
  }

  return paragraphs.join("");
}

export function markdownToDocx(markdown, title = "Document") {
  const body = [
    paragraph(run(title, { bold: true, size: 44 }), { after: 220 }),
    markdownToBody(markdown),
  ].join("");
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

  const now = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${xml(title)}</dc:title><dc:creator>ClickCampaigns</dc:creator><cp:lastModifiedBy>ClickCampaigns</cp:lastModifiedBy>
<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;

  const app = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>ClickCampaigns</Application></Properties>`;

  return createZip([
    { name: "[Content_Types].xml", data: contentTypes },
    { name: "_rels/.rels", data: rels },
    { name: "word/document.xml", data: document },
    { name: "docProps/core.xml", data: core },
    { name: "docProps/app.xml", data: app },
  ]);
}

/* ------------------------------------------------------------------- bundle */

function campaignSnapshot(campaign) {
  return {
    id: campaign.id,
    name: campaign.name,
    createdAt: campaign.createdAt,
    status: campaign.status,
    agents: campaign.agents || [],
    brief: campaign.brief || {},
    brand: campaign.brand || null,
    selections: campaign.selections || {},
    settings: campaign.settings || {},
    notes: campaign.notes || [],
    agentNotes: campaign.agentNotes || {},
  };
}

export async function campaignBundle(campaign) {
  const folder = bundleName(campaign);
  const files = await listDeliverables(campaign.id);
  const entries = [];

  const brief = `# ${campaign.name}\n\nExported ${new Date().toLocaleString()}\n\n## Campaign brief\n\n\`\`\`\n${buildBrief(
    campaign
  )}\n\`\`\`\n\n## Files in this package\n\n${files.map((f) => `- \`${f.filename}\``).join("\n")}\n`;
  entries.push({ name: `${folder}/brief.md`, data: brief });
  entries.push({ name: `${folder}/campaign.json`, data: JSON.stringify(campaignSnapshot(campaign), null, 2) });

  for (const file of files) {
    try {
      const content = await readDeliverable(campaign.id, file.filename);
      entries.push({ name: `${folder}/files/${file.filename}`, data: content });
    } catch {
      // A file removed mid-export should not fail the whole bundle.
    }
  }

  return createZip(entries);
}
