import { strToU8, zipSync } from "fflate";
import { caseDetails } from "./caseFile";
import { WORKED_EXAMPLE, howToSteps } from "./content";
import { entryLabel, massMysteryNoun, massThemeInfo } from "./types";
import type { MassBookDesign, MassEliminationBook } from "./types";

/**
 * A small PowerPoint deck for a mass-elimination book. The deck is text only:
 * cover, contents, case file, rules, worked example, questions, answer key and
 * epilogue. It is built as Office Open XML and zipped with fflate, so the tool
 * needs no extra dependency.
 */

const EMU_W = 12192000; // 13.333 in, 16:9
const EMU_H = 6858000; // 7.5 in
const INCH = 914400;

const inch = (value: number) => Math.round(value * INCH);

const SLIDE_W = EMU_W;
const SLIDE_H = EMU_H;
const MARGIN = inch(0.7);
const BODY_W = SLIDE_W - MARGIN * 2;

type Run = {
  text: string;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  font?: string;
};

type Line = {
  runs: Run[];
  gapBefore?: number;
  align?: "l" | "ctr" | "r";
};

type Box = {
  x: number;
  y: number;
  w: number;
  h: number;
  lines: Line[];
};

const DEFAULT_INK = "2A2722";
const SOFT_INK = "5E5244";

function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

function accentColor(design: MassBookDesign): string {
  if (design.grayscale) return "585858";
  const hex = design.accentColor.replace("#", "").toUpperCase();
  return /^[0-9A-F]{6}$/.test(hex) ? hex : "9D773F";
}

function runXml(run: Run, themeFont: string): string {
  const size = Math.max(800, Math.round((run.size ?? 16) * 100));
  const font = run.font ?? themeFont;
  const bold = run.bold ? ' b="1"' : "";
  const italic = run.italic ? ' i="1"' : "";
  const color = run.color ?? DEFAULT_INK;
  return (
    `<a:r><a:rPr lang="en-US" sz="${size}"${bold}${italic} dirty="0">` +
    `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>` +
    `<a:latin typeface="${escapeXml(font)}"/><a:cs typeface="${escapeXml(font)}"/>` +
    `</a:rPr><a:t>${escapeXml(run.text)}</a:t></a:r>`
  );
}

function lineXml(line: Line, themeFont: string): string {
  const gap = line.gapBefore ? `<a:spcBef><a:spcPts val="${Math.round(line.gapBefore * 100)}"/></a:spcBef>` : "";
  const align = line.align ? ` algn="${line.align}"` : "";
  const runs = line.runs.map((run) => runXml(run, themeFont)).join("");
  return `<a:p><a:pPr${align}>${gap}</a:pPr>${runs}</a:p>`;
}

function textShapeXml(box: Box, id: number, themeFont: string, name: string): string {
  const paragraphs = box.lines.map((line) => lineXml(line, themeFont)).join("");
  return (
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXml(name)}"/>` +
    `<p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>` +
    `<p:spPr><a:xfrm><a:off x="${box.x}" y="${box.y}"/><a:ext cx="${box.w}" cy="${box.h}"/></a:xfrm>` +
    `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>` +
    `<p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0"><a:normAutofit/></a:bodyPr>` +
    `<a:lstStyle/>${paragraphs}</p:txBody></p:sp>`
  );
}

function slideXml(boxes: Box[], themeFont: string): string {
  const shapes = boxes.map((box, index) => textShapeXml(box, index + 2, themeFont, `Text ${index + 1}`)).join("");
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
    `xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">` +
    `<p:cSld><p:spTree>` +
    `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
    `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>` +
    `<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>` +
    shapes +
    `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`
  );
}

const slideRels = (): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
  `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>` +
  `</Relationships>`;

function presentationXml(slideCount: number): string {
  const ids = Array.from({ length: slideCount }, (_, index) => {
    return `<p:sldId id="${256 + index}" r:id="rId${index + 2}"/>`;
  }).join("");
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
    `xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" saveSubsetFonts="1">` +
    `<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
    `<p:sldIdLst>${ids}</p:sldIdLst>` +
    `<p:sldSz cx="${EMU_W}" cy="${EMU_H}"/><p:notesSz cx="6858000" cy="9144000"/>` +
    `</p:presentation>`
  );
}

function presentationRels(slideCount: number): string {
  const slides = Array.from({ length: slideCount }, (_, index) => {
    return `<Relationship Id="rId${index + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${index + 1}.xml"/>`;
  }).join("");
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>` +
    slides +
    `</Relationships>`
  );
}

function contentTypesXml(slideCount: number): string {
  const slides = Array.from({ length: slideCount }, (_, index) => {
    return `<Override PartName="/ppt/slides/slide${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`;
  }).join("");
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>` +
    `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>` +
    `<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>` +
    `<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>` +
    slides +
    `</Types>`
  );
}

const rootRels = (): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
  `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>` +
  `</Relationships>`;

const slideMasterXml = (): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ` +
  `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
  `xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">` +
  `<p:cSld><p:spTree>` +
  `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
  `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>` +
  `<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>` +
  `</p:spTree></p:cSld>` +
  `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" ` +
  `accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>` +
  `<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>` +
  `</p:sldMaster>`;

const slideMasterRels = (): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
  `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>` +
  `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>` +
  `</Relationships>`;

const slideLayoutXml = (): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ` +
  `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
  `xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">` +
  `<p:cSld name="Blank"><p:spTree>` +
  `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
  `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>` +
  `<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>` +
  `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;

const slideLayoutRels = (): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
  `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>` +
  `</Relationships>`;

const themeXml = (): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="TryTools Press">` +
  `<a:themeElements>` +
  `<a:clrScheme name="TryTools">` +
  `<a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>` +
  `<a:dk2><a:srgbClr val="2A2722"/></a:dk2><a:lt2><a:srgbClr val="E7E1D4"/></a:lt2>` +
  `<a:accent1><a:srgbClr val="9D773F"/></a:accent1><a:accent2><a:srgbClr val="5E5244"/></a:accent2>` +
  `<a:accent3><a:srgbClr val="A58C63"/></a:accent3><a:accent4><a:srgbClr val="C9B891"/></a:accent4>` +
  `<a:accent5><a:srgbClr val="7C7465"/></a:accent5><a:accent6><a:srgbClr val="3F6B4A"/></a:accent6>` +
  `<a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink>` +
  `</a:clrScheme>` +
  `<a:fontScheme name="TryTools">` +
  `<a:majorFont><a:latin typeface="Georgia"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>` +
  `<a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>` +
  `</a:fontScheme>` +
  `<a:fmtScheme name="TryTools">` +
  `<a:fillStyleLst>` +
  `<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>` +
  `<a:solidFill><a:schemeClr val="phClr"><a:lumMod val="110000"/><a:satMod val="105000"/></a:schemeClr></a:solidFill>` +
  `<a:solidFill><a:schemeClr val="phClr"><a:lumMod val="120000"/><a:satMod val="110000"/></a:schemeClr></a:solidFill>` +
  `</a:fillStyleLst>` +
  `<a:lnStyleLst>` +
  `<a:ln w="6350" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln>` +
  `<a:ln w="12700" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln>` +
  `<a:ln w="19050" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln>` +
  `</a:lnStyleLst>` +
  `<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>` +
  `<a:bgFillStyleLst>` +
  `<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>` +
  `<a:solidFill><a:schemeClr val="phClr"><a:lumMod val="95000"/><a:satMod val="105000"/></a:schemeClr></a:solidFill>` +
  `<a:solidFill><a:schemeClr val="phClr"><a:lumMod val="90000"/><a:satMod val="120000"/></a:schemeClr></a:solidFill>` +
  `</a:bgFillStyleLst>` +
  `</a:fmtScheme>` +
  `</a:themeElements>` +
  `</a:theme>`;

/* ------------------------------- slide builders ------------------------------ */

type Slide = { title: string; boxes: Box[] };

const TITLE_BOX_Y = inch(0.5);
const TITLE_BOX_H = inch(0.75);
const BODY_Y = inch(1.45);
const BODY_H = SLIDE_H - BODY_Y - inch(0.55);

function heading(name: string, accent: string, subtitle?: string): Box[] {
  const boxes: Box[] = [
    {
      x: MARGIN,
      y: TITLE_BOX_Y,
      w: BODY_W,
      h: TITLE_BOX_H,
      lines: [{ runs: [{ text: name, size: 30, bold: true, font: "Georgia" }] }],
    },
  ];
  if (subtitle) {
    boxes.push({
      x: MARGIN,
      y: TITLE_BOX_Y + TITLE_BOX_H,
      w: BODY_W,
      h: inch(0.42),
      lines: [{ runs: [{ text: subtitle, size: 12, color: accent }] }],
    });
  }
  return boxes;
}

function bodyBox(lines: Line[], y = BODY_Y, h = BODY_H): Box {
  return { x: MARGIN, y, w: BODY_W, h, lines };
}

function coverSlide(book: MassEliminationBook, accent: string): Slide {
  const theme = massThemeInfo(book.settings.theme);
  const stats = `${book.quality.totals.candidates.toLocaleString("en-US")} ${theme.many} · ${book.pages.length} pages · ${book.clues.length} questions`;
  return {
    title: "Cover",
    boxes: [
      {
        x: MARGIN,
        y: inch(0.9),
        w: BODY_W,
        h: inch(0.4),
        lines: [{ runs: [{ text: `MASS ELIMINATION ${theme.story.toUpperCase()}`, size: 12, bold: true, color: accent }] }],
      },
      {
        x: MARGIN,
        y: inch(1.5),
        w: inch(10.5),
        h: inch(2.2),
        lines: [{ runs: [{ text: book.title, size: 44, bold: true, font: "Georgia" }] }],
      },
      {
        x: MARGIN,
        y: inch(3.5),
        w: inch(10.5),
        h: inch(0.9),
        lines: [
          {
            runs: [
              {
                text: book.subtitle || "A mass elimination mystery",
                size: 18,
                italic: true,
                color: SOFT_INK,
                font: "Georgia",
              },
            ],
          },
        ],
      },
      {
        x: MARGIN,
        y: inch(4.5),
        w: BODY_W,
        h: inch(0.5),
        lines: [{ runs: [{ text: stats, size: 13, color: SOFT_INK }] }],
      },
      {
        x: MARGIN,
        y: inch(5.05),
        w: inch(10.5),
        h: inch(0.6),
        lines: [
          {
            runs: [
              {
                text: book.settings.design.coverTagline,
                size: 14,
                italic: true,
                color: SOFT_INK,
                font: "Georgia",
              },
            ],
          },
        ],
      },
      {
        x: MARGIN,
        y: inch(6.5),
        w: BODY_W,
        h: inch(0.4),
        lines: [{ runs: [{ text: book.author || "TryTools Press", size: 14 }] }],
      },
    ],
  };
}

type TocRow = { label: string; page?: string };

function tocRows(book: MassEliminationBook): TocRow[] {
  const design = book.settings.design;
  const theme = massThemeInfo(book.settings.theme);
  const rows: TocRow[] = [];
  if (design.showCaseFile) rows.push({ label: design.caseFileHeading || theme.caseFileHeading });
  if (design.showCastCards) rows.push({ label: "The cast" });
  rows.push({ label: "How to solve" }, { label: "A worked example" });
  rows.push({ label: design.cluesHeading || theme.cluesHeading });
  if (design.evidenceCards) rows.push({ label: "Evidence cards" });
  if (design.sideCases) rows.push({ label: "Side cases" });
  for (const chapter of book.chapters) {
    rows.push({ label: `Chapter ${chapter.number}. ${chapter.title}`, page: String(chapter.pageStart) });
  }
  if (design.showChallenge) rows.push({ label: design.challengeHeading || "Challenge to the reader" });
  rows.push({ label: design.answerKeyHeading || "Answer key" });
  if (design.showEpilogue) rows.push({ label: design.epilogueHeading || "Epilogue" });
  if (design.showNotesPage) rows.push({ label: design.notesHeading || "Notes" });
  if (design.backMatterText.trim()) rows.push({ label: design.backMatterHeading || "About the book" });
  return rows;
}

function contentsSlides(book: MassEliminationBook, accent: string): Slide[] {
  const design = book.settings.design;
  if (!design.showToc) return [];
  const rows = tocRows(book);
  const perSlide = 18;
  const slides: Slide[] = [];
  for (let start = 0; start < rows.length; start += perSlide) {
    const chunk = rows.slice(start, start + perSlide);
    const lines: Line[] = chunk.map((row) => ({
      runs: [
        { text: row.label, size: 14 },
        ...(row.page ? [{ text: `    ${row.page}`, size: 12, color: accent } as Run] : []),
      ],
      gapBefore: 6,
    }));
    slides.push({
      title: "Contents",
      boxes: [...heading("Contents", accent), bodyBox(lines)],
    });
  }
  return slides;
}

function caseSlide(book: MassEliminationBook, accent: string): Slide {
  const details = caseDetails(book);
  const design = book.settings.design;
  const facts: Line[] = [
    ["Victim", details.victim],
    ["Scene", details.place],
    ["Found", details.date],
    ["Case no.", details.caseNumber],
  ].map(([label, value]) => ({
    runs: [
      { text: `${label}: `, size: 14, bold: true, color: accent },
      { text: value, size: 14 },
    ],
    gapBefore: 6,
  }));
  const cast: Line[] = [
    `${details.detective} - lead investigator`,
    `${details.witnesses[0]} - booked the room next door`,
    `${details.witnesses[1]} - heard the argument just after midnight`,
    `${details.witnesses[2]} - found the door open at dawn`,
  ].map((text) => ({ runs: [{ text, size: 12, color: SOFT_INK }], gapBefore: 4 }));
  return {
    title: "Case file",
    boxes: [
      ...heading(design.caseFileHeading || massThemeInfo(book.settings.theme).caseFileHeading, accent),
      bodyBox([...facts, { runs: [{ text: "Cast of characters", size: 14, bold: true }], gapBefore: 18 }, ...cast]),
    ],
  };
}

function howToSlide(book: MassEliminationBook, accent: string): Slide {
  const design = book.settings.design;
  const noun = massMysteryNoun(book.settings.mystery);
  const theme = massThemeInfo(book.settings.theme);
  const intro = design.introduction.trim() || book.description;
  const steps = howToSteps(noun, book.settings.useSurnames, theme);
  const lines: Line[] = [
    { runs: [{ text: intro, size: 13, color: SOFT_INK, italic: true }] },
    ...steps.map((step, index) => ({
      runs: [{ text: `${index + 1}. ${step}`, size: 12 }],
      gapBefore: 10,
    })),
  ];
  return { title: "How to solve", boxes: [...heading("How to solve", accent), bodyBox(lines)] };
}

function workedExampleSlide(accent: string): Slide {
  const steps: Line[] = WORKED_EXAMPLE.steps.map(([question, result]) => ({
    runs: [
      { text: question, size: 13, bold: true },
      { text: `  ${result}`, size: 12, color: SOFT_INK },
    ],
    gapBefore: 8,
  }));
  return {
    title: "A worked example",
    boxes: [
      ...heading("A worked example", accent),
      bodyBox([
        { runs: [{ text: WORKED_EXAMPLE.intro, size: 12, color: SOFT_INK }] },
        {
          runs: [
            { text: WORKED_EXAMPLE.caption, size: 10, bold: true, color: accent },
            { text: `   ${WORKED_EXAMPLE.names.join("   ")}`, size: 13 },
          ],
          gapBefore: 14,
        },
        ...steps,
        { runs: [{ text: WORKED_EXAMPLE.answer, size: 15, bold: true, italic: true }], gapBefore: 14 },
      ]),
    ],
  };
}

function questionSlides(book: MassEliminationBook, accent: string): Slide[] {
  const design = book.settings.design;
  const perSlide = 6;
  const slides: Slide[] = [];
  for (let start = 0; start < book.clues.length; start += perSlide) {
    const chunk = book.clues.slice(start, start + perSlide);
    const lines: Line[] = [];
    chunk.forEach((clue) => {
      lines.push({
        runs: [{ text: `${clue.number}. ${clue.text}`, size: 12 }],
        gapBefore: 10,
      });
      if (design.showClueTypes) {
        lines.push({ runs: [{ text: clue.kind.toUpperCase(), size: 8, color: "9A8D7B" }] });
      }
    });
    slides.push({
      title: design.cluesHeading || "The questions",
      boxes: [
        ...heading(design.cluesHeading || "The questions", accent),
        bodyBox(lines, BODY_Y - inch(0.1), BODY_H + inch(0.1)),
      ],
    });
  }
  return slides;
}

function answerSlides(book: MassEliminationBook, accent: string): Slide[] {
  const design = book.settings.design;
  const answer = book.candidates.find((candidate) => candidate.id === book.answerId);
  const chapter = book.chapters.find((item) => item.number === answer?.chapterNumber);
  const noun = massMysteryNoun(book.settings.mystery);
  const headerLines: Line[] = [
    { runs: [{ text: `The ${noun} is`, size: 14, italic: true, color: SOFT_INK }] },
    {
      runs: [
        {
          text: book.candidates.find((item) => item.id === book.answerId)
            ? entryLabel(book.candidates.find((item) => item.id === book.answerId)!)
            : book.answerName,
          size: 34,
          bold: true,
          font: "Georgia",
        },
      ],
      gapBefore: 6,
    },
    {
      runs: [
        {
          text: `Page ${answer?.pageNumber ?? "?"}${chapter ? ` · Chapter ${chapter.number}: ${chapter.title}` : ""}`,
          size: 13,
          color: SOFT_INK,
        },
      ],
      gapBefore: 8,
    },
  ];
  const perSlide = 10;
  const slides: Slide[] = [];
  const chunks: Line[][] = [];
  for (let start = 0; start < book.clues.length; start += perSlide) {
    chunks.push(
      book.clues.slice(start, start + perSlide).map((clue) => ({
        runs: [
          { text: `${clue.number}. `, size: 10, bold: true, color: accent },
          { text: `${clue.text}  `, size: 10 },
          { text: `(${clue.ruleOutCount.toLocaleString("en-US")} ruled out)`, size: 9, color: "9A8D7B" },
        ],
        gapBefore: 4,
      }))
    );
  }
  if (chunks.length === 0) chunks.push([]);
  chunks.forEach((chunk, index) => {
    const lines: Line[] =
      index === 0
        ? [...headerLines, { runs: [{ text: "Question audit", size: 12, bold: true, color: accent }], gapBefore: 18 }, ...chunk]
        : chunk;
    slides.push({
      title: design.answerKeyHeading || "Answer key",
      boxes: [...heading(design.answerKeyHeading || "Answer key", accent), bodyBox(lines)],
    });
  });
  return slides;
}

function epilogueSlide(book: MassEliminationBook, accent: string): Slide {
  const design = book.settings.design;
  const place = book.chapters.find((chapter) => chapter.hasPlace)?.place ?? "final";
  const text = design.epilogueText
    .replace(
      /\{name\}/g,
      book.candidates.find((item) => item.id === book.answerId)
        ? entryLabel(book.candidates.find((item) => item.id === book.answerId)!)
        : book.answerName
    )
    .replace(/\{noun\}/g, massMysteryNoun(book.settings.mystery))
    .replace(/\{place\}/g, place);
  return {
    title: design.epilogueHeading || "Epilogue",
    boxes: [
      ...heading(design.epilogueHeading || "Epilogue", accent),
      bodyBox([
        { runs: [{ text, size: 16, color: SOFT_INK, italic: true }] },
        { runs: [{ text: "Case file closed.", size: 12, color: "7C7465" }], gapBefore: 22 },
      ]),
    ],
  };
}

/* -------------------------------- public API -------------------------------- */

export async function massEliminationPptx(book: MassEliminationBook): Promise<Blob> {
  const accent = accentColor(book.settings.design);
  const design = book.settings.design;

  const slides: Slide[] = [
    coverSlide(book, accent),
    ...contentsSlides(book, accent),
    ...(design.showCaseFile ? [caseSlide(book, accent)] : []),
    howToSlide(book, accent),
    workedExampleSlide(accent),
    ...questionSlides(book, accent),
    ...answerSlides(book, accent),
    ...(design.showEpilogue ? [epilogueSlide(book, accent)] : []),
  ];

  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(contentTypesXml(slides.length)),
    "_rels/.rels": strToU8(rootRels()),
    "ppt/presentation.xml": strToU8(presentationXml(slides.length)),
    "ppt/_rels/presentation.xml.rels": strToU8(presentationRels(slides.length)),
    "ppt/slideMasters/slideMaster1.xml": strToU8(slideMasterXml()),
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": strToU8(slideMasterRels()),
    "ppt/slideLayouts/slideLayout1.xml": strToU8(slideLayoutXml()),
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": strToU8(slideLayoutRels()),
    "ppt/theme/theme1.xml": strToU8(themeXml()),
  };

  slides.forEach((slide, index) => {
    const number = index + 1;
    files[`ppt/slides/slide${number}.xml`] = strToU8(slideXml(slide.boxes, "Arial"));
    files[`ppt/slides/_rels/slide${number}.xml.rels`] = strToU8(slideRels());
  });

  const zipped = zipSync(files, { level: 6 });
  return new Blob([zipped as unknown as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
}

export async function downloadMassEliminationPptx(book: MassEliminationBook): Promise<void> {
  const blob = await massEliminationPptx(book);
  const base = (book.title || "mass-elimination-mystery")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${base || "mass-elimination-mystery"}-book.pptx`;
  link.click();
  URL.revokeObjectURL(url);
}
